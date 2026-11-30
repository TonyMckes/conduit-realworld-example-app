
# CloudFront Origin Access Control for the private frontend bucket.
resource "aws_cloudfront_origin_access_control" "frontend" {
  name                              = "${local.common_name}-frontend-oac"
  description                       = "OAC for the private Conduit frontend S3 bucket"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# CloudFront distribution with S3 frontend and EC2 API origins.
resource "aws_cloudfront_distribution" "main" {
  enabled             = true
  is_ipv6_enabled     = true
  comment             = "${local.common_name} frontend and API distribution"
  price_class         = "PriceClass_200"
  default_root_object = "index.html"

  # Origin 1: Private S3 frontend bucket.
  origin {
    domain_name                 = aws_s3_bucket.frontend.bucket_regional_domain_name
    origin_id                   = "S3-${aws_s3_bucket.frontend.id}"
    origin_access_control_id    = aws_cloudfront_origin_access_control.frontend.id
    connection_attempts         = 3
    connection_timeout          = 10
    response_completion_timeout = 0

    s3_origin_config {
      origin_access_identity = ""
    }
  }

  # Origin 2: EC2 instance for backend API requests.
  origin {
    domain_name                 = aws_eip.app.public_dns
    origin_id                   = "EC2-${local.common_name}-api"
    connection_attempts         = 3
    connection_timeout          = 10
    response_completion_timeout = 0

    custom_origin_config {
      http_port                = 80
      https_port               = 443
      origin_keepalive_timeout = 5
      origin_protocol_policy   = "http-only"
      origin_read_timeout      = 30
      origin_ssl_protocols     = ["TLSv1.2"]
    }
  }

  # Default behavior: serve frontend files from private S3.
  default_cache_behavior {
    target_origin_id       = "S3-${aws_s3_bucket.frontend.id}"
    viewer_protocol_policy = "redirect-to-https"

    allowed_methods = ["GET", "HEAD"]
    cached_methods  = ["GET", "HEAD"]

    cache_policy_id = data.aws_cloudfront_cache_policy.caching_optimized.id

    compress = true
  }

  # API behavior: route /api/* to EC2 without caching.
  ordered_cache_behavior {
    path_pattern           = "/api/*"
    target_origin_id       = "EC2-${local.common_name}-api"
    viewer_protocol_policy = "redirect-to-https"

    allowed_methods = [
      "GET",
      "HEAD",
      "OPTIONS",
      "PUT",
      "POST",
      "PATCH",
      "DELETE"
    ]

    cached_methods = ["GET", "HEAD", "OPTIONS"]

    cache_policy_id          = data.aws_cloudfront_cache_policy.caching_disabled.id
    origin_request_policy_id = data.aws_cloudfront_origin_request_policy.all_viewer_except_host_header.id

    compress = true
  }

  # Use the default CloudFront TLS certificate.
  viewer_certificate {
    cloudfront_default_certificate = true
    minimum_protocol_version       = "TLSv1"
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  tags = merge(local.common_tags, {
    Name = "${local.common_name}-cloudfront"
  })

  # Preserve the existing live origins during pipeline infrastructure creation.
  lifecycle {
    ignore_changes = [origin]
  }
}

# AWS-managed cache policy: optimized caching for frontend content.
data "aws_cloudfront_cache_policy" "caching_optimized" {
  name = "Managed-CachingOptimized"
}

# AWS-managed cache policy: disable caching for API requests.
data "aws_cloudfront_cache_policy" "caching_disabled" {
  name = "Managed-CachingDisabled"
}

# Forward viewer headers, cookies and query strings except the Host header.
data "aws_cloudfront_origin_request_policy" "all_viewer_except_host_header" {
  name = "Managed-AllViewerExceptHostHeader"
}

# Allow CloudFront to retrieve objects from the private S3 bucket.
resource "aws_s3_bucket_policy" "frontend" {
  bucket = aws_s3_bucket.frontend.id

  policy = jsonencode({
    Version = "2012-10-17"

    Statement = [
      {
        Sid    = "AllowCloudFrontServicePrincipalReadOnly"
        Effect = "Allow"

        Principal = {
          Service = "cloudfront.amazonaws.com"
        }

        Action = [
          "s3:GetObject"
        ]

        Resource = "${aws_s3_bucket.frontend.arn}/*"

        Condition = {
          StringEquals = {
            "AWS:SourceArn" = aws_cloudfront_distribution.main.arn
          }
        }
      }
    ]
  })

  depends_on = [
    aws_s3_bucket_public_access_block.frontend
  ]
}
