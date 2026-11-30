# CloudWatch logs for the backend CodeBuild project.
resource "aws_cloudwatch_log_group" "backend_pipeline" {
  name              = "/aws/codebuild/${local.common_name}-backend"
  retention_in_days = 14

  tags = merge(local.common_tags, {
    Name = "${local.common_name}-backend-build-logs"
  })
}

# CloudWatch logs for the frontend CodeBuild project.
resource "aws_cloudwatch_log_group" "frontend_pipeline" {
  name              = "/aws/codebuild/${local.common_name}-frontend"
  retention_in_days = 14

  tags = merge(local.common_tags, {
    Name = "${local.common_name}-frontend-build-logs"
  })
}