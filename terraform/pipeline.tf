
# ---------------------------------------------------------
# DATA SOURCES AND PIPELINE VARIABLES
# ---------------------------------------------------------

data "aws_partition" "current" {}

variable "github_repository" {
  description = "GitHub repository in owner/repository format"
  type        = string
  default     = "dhrumil1608/conduit-realworld-example-app"
}

variable "github_branch" {
  description = "Git branch used for automatic deployments"
  type        = string
  default     = "develop"
}


# ---------------------------------------------------------
# SHARED PIPELINE ARTIFACT BUCKET
# ---------------------------------------------------------

resource "aws_s3_bucket" "pipeline_artifacts" {
  bucket = "${local.common_name}-pipeline-artifacts-${data.aws_caller_identity.current.account_id}"

  # Learning-project setting specified in the capstone.
  force_destroy = true

  tags = merge(local.common_tags, {
    Name = "${local.common_name}-pipeline-artifacts"
  })
}

resource "aws_s3_bucket_public_access_block" "pipeline_artifacts" {
  bucket = aws_s3_bucket.pipeline_artifacts.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_ownership_controls" "pipeline_artifacts" {
  bucket = aws_s3_bucket.pipeline_artifacts.id

  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "pipeline_artifacts" {
  bucket = aws_s3_bucket.pipeline_artifacts.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_versioning" "pipeline_artifacts" {
  bucket = aws_s3_bucket.pipeline_artifacts.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_policy" "pipeline_artifacts" {
  bucket = aws_s3_bucket.pipeline_artifacts.id

  policy = jsonencode({
    Version = "2012-10-17"

    Statement = [
      {
        Sid       = "DenyInsecureTransport"
        Effect    = "Deny"
        Principal = "*"
        Action    = "s3:*"
        Resource = [
          aws_s3_bucket.pipeline_artifacts.arn,
          "${aws_s3_bucket.pipeline_artifacts.arn}/*"
        ]

        Condition = {
          Bool = {
            "aws:SecureTransport" = "false"
          }
        }
      }
    ]
  })

  depends_on = [
    aws_s3_bucket_public_access_block.pipeline_artifacts
  ]
}


# ---------------------------------------------------------
# GITHUB CONNECTION
# ---------------------------------------------------------

resource "aws_codestarconnections_connection" "github" {
  name          = "${local.common_name}-github"
  provider_type = "GitHub"

  tags = merge(local.common_tags, {
    Name = "${local.common_name}-github-connection"
  })
}


# ---------------------------------------------------------
# CODEBUILD PROJECT: BACKEND
# ---------------------------------------------------------

resource "aws_codebuild_project" "backend" {
  name         = "${local.common_name}-backend-build"
  description  = "Build and validate the Conduit backend"
  service_role = aws_iam_role.backend_codebuild.arn

  build_timeout = 20

  artifacts {
    type = "CODEPIPELINE"
  }

  environment {
    compute_type                = "BUILD_GENERAL1_SMALL"
    image                       = "aws/codebuild/standard:7.0"
    type                        = "LINUX_CONTAINER"
    image_pull_credentials_type = "CODEBUILD"
    privileged_mode             = false
  }

  logs_config {
    cloudwatch_logs {
      group_name  = aws_cloudwatch_log_group.backend_pipeline.name
      stream_name = "backend"
      status      = "ENABLED"
    }
  }

  source {
    type      = "CODEPIPELINE"
    buildspec = "buildspec-backend.yml"
  }

  tags = merge(local.common_tags, {
    Name = "${local.common_name}-backend-build"
  })
}


# ---------------------------------------------------------
# CODEBUILD PROJECT: FRONTEND
# ---------------------------------------------------------

resource "aws_codebuild_project" "frontend" {
  name         = "${local.common_name}-frontend-build"
  description  = "Build and deploy the Conduit React frontend"
  service_role = aws_iam_role.frontend_codebuild.arn

  build_timeout = 20

  # The frontend buildspec deploys directly to S3.
  artifacts {
    type = "CODEPIPELINE"
  }

  environment {
    compute_type                = "BUILD_GENERAL1_SMALL"
    image                       = "aws/codebuild/standard:7.0"
    type                        = "LINUX_CONTAINER"
    image_pull_credentials_type = "CODEBUILD"
    privileged_mode             = false

    environment_variable {
      name  = "FRONTEND_BUCKET"
      value = aws_s3_bucket.frontend.bucket
    }

    environment_variable {
      name  = "DISTRIBUTION_ID"
      value = aws_cloudfront_distribution.main.id
    }
  }

  logs_config {
    cloudwatch_logs {
      group_name  = aws_cloudwatch_log_group.frontend_pipeline.name
      stream_name = "frontend"
      status      = "ENABLED"
    }
  }

  source {
    type      = "CODEPIPELINE"
    buildspec = "buildspec-frontend.yml"
  }

  tags = merge(local.common_tags, {
    Name = "${local.common_name}-frontend-build"
  })
}


# ---------------------------------------------------------
# CODEDEPLOY APPLICATION
# ---------------------------------------------------------

resource "aws_codedeploy_app" "backend" {
  name             = "${local.common_name}-backend"
  compute_platform = "Server"

  tags = merge(local.common_tags, {
    Name = "${local.common_name}-backend-codedeploy"
  })
}


# ---------------------------------------------------------
# CODEDEPLOY DEPLOYMENT GROUP
# ---------------------------------------------------------

resource "aws_codedeploy_deployment_group" "backend" {
  app_name              = aws_codedeploy_app.backend.name
  deployment_group_name = "${local.common_name}-backend-dev"
  service_role_arn      = aws_iam_role.codedeploy.arn

  deployment_config_name = "CodeDeployDefault.AllAtOnce"

  deployment_style {
    deployment_type   = "IN_PLACE"
    deployment_option = "WITHOUT_TRAFFIC_CONTROL"
  }

  # Match the actual tags on the existing EC2 instance.
  ec2_tag_set {
    ec2_tag_filter {
      key   = "Environment"
      type  = "KEY_AND_VALUE"
      value = local.environment
    }

    ec2_tag_filter {
      key   = "App"
      type  = "KEY_AND_VALUE"
      value = var.project_name
    }
  }

  auto_rollback_configuration {
    enabled = true
    events  = ["DEPLOYMENT_FAILURE"]
  }

  tags = merge(local.common_tags, {
    Name = "${local.common_name}-backend-deployment-group"
  })
}


# ---------------------------------------------------------
# BACKEND CODEPIPELINE V2
# ---------------------------------------------------------

resource "aws_codepipeline" "backend" {
  name           = "${local.common_name}-backend-pipeline"
  role_arn       = aws_iam_role.pipeline.arn
  pipeline_type  = "V2"
  execution_mode = "QUEUED"

  artifact_store {
    location = aws_s3_bucket.pipeline_artifacts.bucket
    type     = "S3"
  }

  # Trigger only for backend/deployment-related changes on develop.
  trigger {
    provider_type = "CodeStarSourceConnection"

    git_configuration {
      source_action_name = "Source"

      push {
        branches {
          includes = [var.github_branch]
        }

        file_paths {
          includes = [
            "backend/**",
            "scripts/**",
            "appspec.yml",
            "buildspec-backend.yml",
            "ecosystem.config.js"
          ]
        }
      }
    }
  }

  stage {
    name = "Source"

    action {
      name             = "Source"
      category         = "Source"
      owner            = "AWS"
      provider         = "CodeStarSourceConnection"
      version          = "1"
      output_artifacts = ["SourceOutput"]

      configuration = {
        ConnectionArn    = aws_codestarconnections_connection.github.arn
        FullRepositoryId = var.github_repository
        BranchName       = var.github_branch
        DetectChanges    = "false"
      }
    }
  }

  stage {
    name = "Build"

    action {
      name             = "BuildBackend"
      category         = "Build"
      owner            = "AWS"
      provider         = "CodeBuild"
      version          = "1"
      input_artifacts  = ["SourceOutput"]
      output_artifacts = ["BackendBuildOutput"]

      configuration = {
        ProjectName = aws_codebuild_project.backend.name
      }
    }
  }

  stage {
    name = "Deploy"

    action {
      name            = "DeployBackend"
      category        = "Deploy"
      owner           = "AWS"
      provider        = "CodeDeploy"
      version         = "1"
      input_artifacts = ["BackendBuildOutput"]

      configuration = {
        ApplicationName     = aws_codedeploy_app.backend.name
        DeploymentGroupName = aws_codedeploy_deployment_group.backend.deployment_group_name
      }
    }
  }

  tags = merge(local.common_tags, {
    Name = "${local.common_name}-backend-pipeline"
  })
}


# ---------------------------------------------------------
# FRONTEND CODEPIPELINE V2
# ---------------------------------------------------------

resource "aws_codepipeline" "frontend" {
  name           = "${local.common_name}-frontend-pipeline"
  role_arn       = aws_iam_role.pipeline.arn
  pipeline_type  = "V2"
  execution_mode = "QUEUED"

  artifact_store {
    location = aws_s3_bucket.pipeline_artifacts.bucket
    type     = "S3"
  }

  # Trigger only for frontend/build configuration changes on develop.
  trigger {
    provider_type = "CodeStarSourceConnection"

    git_configuration {
      source_action_name = "Source"

      push {
        branches {
          includes = [var.github_branch]
        }

        file_paths {
          includes = [
            "frontend/**",
            "buildspec-frontend.yml",
            "package.json",
            "package-lock.json"
          ]
        }
      }
    }
  }

  stage {
    name = "Source"

    action {
      name             = "Source"
      category         = "Source"
      owner            = "AWS"
      provider         = "CodeStarSourceConnection"
      version          = "1"
      output_artifacts = ["SourceOutput"]

      configuration = {
        ConnectionArn    = aws_codestarconnections_connection.github.arn
        FullRepositoryId = var.github_repository
        BranchName       = var.github_branch
        DetectChanges    = "false"
      }
    }
  }

  stage {
    name = "Build"

    action {
      name            = "BuildFrontend"
      category        = "Build"
      owner           = "AWS"
      provider        = "CodeBuild"
      version         = "1"
      input_artifacts = ["SourceOutput"]

      configuration = {
        ProjectName = aws_codebuild_project.frontend.name
      }
    }
  }

  tags = merge(local.common_tags, {
    Name = "${local.common_name}-frontend-pipeline"
  })
}
