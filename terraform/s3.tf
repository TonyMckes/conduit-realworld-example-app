
# Retrieve the current AWS account ID for a globally unique bucket name.
data "aws_caller_identity" "current" {}

# Private S3 bucket for the Conduit React frontend.
resource "aws_s3_bucket" "frontend" {
  bucket = "${local.common_name}-frontend-${data.aws_caller_identity.current.account_id}"

  tags = merge(local.common_tags, {
    Name = "${local.common_name}-frontend"
  })
}

# Block all public access to the frontend bucket.
resource "aws_s3_bucket_public_access_block" "frontend" {
  bucket = aws_s3_bucket.frontend.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Enforce bucket-owner ownership for uploaded objects.
resource "aws_s3_bucket_ownership_controls" "frontend" {
  bucket = aws_s3_bucket.frontend.id

  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

# Encrypt frontend objects at rest using S3-managed encryption.
resource "aws_s3_bucket_server_side_encryption_configuration" "frontend" {
  bucket = aws_s3_bucket.frontend.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}
