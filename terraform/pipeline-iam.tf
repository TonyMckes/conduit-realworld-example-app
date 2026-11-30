# ---------------------------------------------------------
# SERVICE TRUST POLICIES
# ---------------------------------------------------------

data "aws_iam_policy_document" "pipeline_assume_role" {
  statement {
    effect = "Allow"

    principals {
      type        = "Service"
      identifiers = ["codepipeline.amazonaws.com"]
    }

    actions = ["sts:AssumeRole"]
  }
}

data "aws_iam_policy_document" "codebuild_assume_role" {
  statement {
    effect = "Allow"

    principals {
      type        = "Service"
      identifiers = ["codebuild.amazonaws.com"]
    }

    actions = ["sts:AssumeRole"]
  }
}

data "aws_iam_policy_document" "codedeploy_assume_role" {
  statement {
    effect = "Allow"

    principals {
      type        = "Service"
      identifiers = ["codedeploy.amazonaws.com"]
    }

    actions = ["sts:AssumeRole"]
  }
}


# ---------------------------------------------------------
# CODEPIPELINE SERVICE ROLE
# ---------------------------------------------------------

resource "aws_iam_role" "pipeline" {
  name               = "${local.common_name}-pipeline-role"
  description        = "Service role for Conduit CodePipeline"
  assume_role_policy = data.aws_iam_policy_document.pipeline_assume_role.json

  tags = merge(local.common_tags, {
    Name = "${local.common_name}-pipeline-role"
  })
}

data "aws_iam_policy_document" "pipeline_permissions" {
  # Access only the pipeline artifact bucket.
  statement {
    sid    = "PipelineArtifactBucketAccess"
    effect = "Allow"

    actions = [
      "s3:GetBucketAcl",
      "s3:GetBucketLocation",
      "s3:GetBucketVersioning",
      "s3:ListBucket"
    ]

    resources = [
      aws_s3_bucket.pipeline_artifacts.arn
    ]
  }

  statement {
    sid    = "PipelineArtifactObjectAccess"
    effect = "Allow"

    actions = [
      "s3:GetObject",
      "s3:GetObjectVersion",
      "s3:PutObject"
    ]

    resources = [
      "${aws_s3_bucket.pipeline_artifacts.arn}/*"
    ]
  }

  # Start and inspect only the two Conduit CodeBuild projects.
  statement {
    sid    = "CodeBuildProjectAccess"
    effect = "Allow"

    actions = [
      "codebuild:StartBuild",
      "codebuild:BatchGetBuilds"
    ]

    resources = [
      aws_codebuild_project.backend.arn,
      aws_codebuild_project.frontend.arn
    ]
  }

  # Backend CodeDeploy application and deployment group.
  statement {
    sid    = "CodeDeployApplicationAccess"
    effect = "Allow"

    actions = [
      "codedeploy:GetApplication",
      "codedeploy:GetApplicationRevision",
      "codedeploy:RegisterApplicationRevision"
    ]

    resources = [
      aws_codedeploy_app.backend.arn
    ]
  }

  statement {
    sid    = "CodeDeployDeploymentGroupAccess"
    effect = "Allow"

    actions = [
      "codedeploy:CreateDeployment",
      "codedeploy:GetDeploymentGroup"
    ]

    resources = [
      aws_codedeploy_deployment_group.backend.arn
    ]
  }

  statement {
    sid    = "CodeDeployDeploymentAccess"
    effect = "Allow"

    actions = [
      "codedeploy:GetDeployment"
    ]

    resources = [
      "arn:${data.aws_partition.current.partition}:codedeploy:${var.aws_region}:${data.aws_caller_identity.current.account_id}:deployment/*"
    ]
  }

  statement {
    sid    = "CodeDeployConfigurationAccess"
    effect = "Allow"

    actions = [
      "codedeploy:GetDeploymentConfig"
    ]

    resources = [
      "arn:${data.aws_partition.current.partition}:codedeploy:${var.aws_region}:${data.aws_caller_identity.current.account_id}:deploymentconfig:CodeDeployDefault.AllAtOnce"
    ]
  }

  # Allow CodePipeline to use the GitHub connection.
  # Support both legacy and current CodeConnections ARN prefixes.
  statement {
    sid    = "GitHubConnectionAccess"
    effect = "Allow"

    actions = [
      "codeconnections:UseConnection",
      "codestar-connections:UseConnection"
    ]

    resources = [
      aws_codestarconnections_connection.github.arn,
      replace(
        aws_codestarconnections_connection.github.arn,
        ":codestar-connections:",
        ":codeconnections:"
      )
    ]
  }
}

resource "aws_iam_role_policy" "pipeline" {
  name   = "${local.common_name}-pipeline-policy"
  role   = aws_iam_role.pipeline.id
  policy = data.aws_iam_policy_document.pipeline_permissions.json
}


# ---------------------------------------------------------
# BACKEND CODEBUILD SERVICE ROLE
# ---------------------------------------------------------

resource "aws_iam_role" "backend_codebuild" {
  name               = "${local.common_name}-backend-codebuild-role"
  description        = "Service role for Conduit backend CodeBuild"
  assume_role_policy = data.aws_iam_policy_document.codebuild_assume_role.json

  tags = merge(local.common_tags, {
    Name = "${local.common_name}-backend-codebuild-role"
  })
}

data "aws_iam_policy_document" "backend_codebuild_permissions" {
  statement {
    sid    = "BackendBuildLogs"
    effect = "Allow"

    actions = [
      "logs:CreateLogStream",
      "logs:PutLogEvents"
    ]

    resources = [
      "${aws_cloudwatch_log_group.backend_pipeline.arn}:*"
    ]
  }

  statement {
    sid    = "BackendArtifactBucketAccess"
    effect = "Allow"

    actions = [
      "s3:GetBucketAcl",
      "s3:GetBucketLocation",
      "s3:GetBucketVersioning",
      "s3:ListBucket"
    ]

    resources = [
      aws_s3_bucket.pipeline_artifacts.arn
    ]
  }

  statement {
    sid    = "BackendArtifactObjectAccess"
    effect = "Allow"

    actions = [
      "s3:GetObject",
      "s3:GetObjectVersion",
      "s3:PutObject"
    ]

    resources = [
      "${aws_s3_bucket.pipeline_artifacts.arn}/*"
    ]
  }
}

resource "aws_iam_role_policy" "backend_codebuild" {
  name   = "${local.common_name}-backend-codebuild-policy"
  role   = aws_iam_role.backend_codebuild.id
  policy = data.aws_iam_policy_document.backend_codebuild_permissions.json
}


# ---------------------------------------------------------
# FRONTEND CODEBUILD SERVICE ROLE
# ---------------------------------------------------------

resource "aws_iam_role" "frontend_codebuild" {
  name               = "${local.common_name}-frontend-codebuild-role"
  description        = "Service role for Conduit frontend CodeBuild"
  assume_role_policy = data.aws_iam_policy_document.codebuild_assume_role.json

  tags = merge(local.common_tags, {
    Name = "${local.common_name}-frontend-codebuild-role"
  })
}

data "aws_iam_policy_document" "frontend_codebuild_permissions" {
  statement {
    sid    = "FrontendBuildLogs"
    effect = "Allow"

    actions = [
      "logs:CreateLogStream",
      "logs:PutLogEvents"
    ]

    resources = [
      "${aws_cloudwatch_log_group.frontend_pipeline.arn}:*"
    ]
  }

  statement {
    sid    = "FrontendArtifactBucketAccess"
    effect = "Allow"

    actions = [
      "s3:GetBucketAcl",
      "s3:GetBucketLocation",
      "s3:GetBucketVersioning",
      "s3:ListBucket"
    ]

    resources = [
      aws_s3_bucket.pipeline_artifacts.arn
    ]
  }

  statement {
    sid    = "FrontendArtifactObjectAccess"
    effect = "Allow"

    actions = [
      "s3:GetObject",
      "s3:GetObjectVersion",
      "s3:PutObject"
    ]

    resources = [
      "${aws_s3_bucket.pipeline_artifacts.arn}/*"
    ]
  }

  # Frontend build output is uploaded to the existing private bucket.
  statement {
    sid    = "FrontendBucketList"
    effect = "Allow"

    actions = [
      "s3:GetBucketLocation",
      "s3:ListBucket"
    ]

    resources = [
      aws_s3_bucket.frontend.arn
    ]
  }

  statement {
    sid    = "FrontendObjectDeployment"
    effect = "Allow"

    actions = [
      "s3:GetObject",
      "s3:PutObject",
      "s3:DeleteObject"
    ]

    resources = [
      "${aws_s3_bucket.frontend.arn}/*"
    ]
  }

  # Invalidate only the existing Conduit CloudFront distribution.
  statement {
    sid    = "FrontendCloudFrontInvalidation"
    effect = "Allow"

    actions = [
      "cloudfront:CreateInvalidation"
    ]

    resources = [
      "arn:${data.aws_partition.current.partition}:cloudfront::${data.aws_caller_identity.current.account_id}:distribution/${aws_cloudfront_distribution.main.id}"
    ]
  }
}

resource "aws_iam_role_policy" "frontend_codebuild" {
  name   = "${local.common_name}-frontend-codebuild-policy"
  role   = aws_iam_role.frontend_codebuild.id
  policy = data.aws_iam_policy_document.frontend_codebuild_permissions.json
}


# ---------------------------------------------------------
# CODEDEPLOY SERVICE ROLE
# ---------------------------------------------------------

resource "aws_iam_role" "codedeploy" {
  name               = "${local.common_name}-codedeploy-role"
  description        = "Service role for Conduit CodeDeploy"
  assume_role_policy = data.aws_iam_policy_document.codedeploy_assume_role.json

  tags = merge(local.common_tags, {
    Name = "${local.common_name}-codedeploy-role"
  })
}

resource "aws_iam_role_policy_attachment" "codedeploy" {
  role       = aws_iam_role.codedeploy.name
  policy_arn = "arn:${data.aws_partition.current.partition}:iam::aws:policy/service-role/AWSCodeDeployRole"
}


# ---------------------------------------------------------
# EC2 ARTIFACT BUCKET READ ACCESS
# Extend the existing EC2 role without replacing it.
# ---------------------------------------------------------

data "aws_iam_policy_document" "ec2_pipeline_artifacts" {
  statement {
    sid    = "ReadPipelineArtifacts"
    effect = "Allow"

    actions = [
      "s3:GetBucketLocation",
      "s3:ListBucket"
    ]

    resources = [
      aws_s3_bucket.pipeline_artifacts.arn
    ]
  }

  statement {
    sid    = "ReadPipelineArtifactObjects"
    effect = "Allow"

    actions = [
      "s3:GetObject",
      "s3:GetObjectVersion"
    ]

    resources = [
      "${aws_s3_bucket.pipeline_artifacts.arn}/*"
    ]
  }
}

resource "aws_iam_role_policy" "ec2_pipeline_artifacts" {
  name   = "${local.common_name}-pipeline-artifacts-read"
  role   = aws_iam_role.ec2.id
  policy = data.aws_iam_policy_document.ec2_pipeline_artifacts.json
}