
# Look up the AWS-managed CloudFront origin-facing prefix list.
# This avoids hardcoding a region-specific prefix list ID.

data "aws_ec2_managed_prefix_list" "cloudfront_origin_facing" {
  name = "com.amazonaws.global.cloudfront.origin-facing"
}

# Security group for the Conduit application EC2 instance.
resource "aws_security_group" "ec2" {
  name        = "${local.common_name}-ec2-sg"
  description = "Security group for the Conduit application EC2 instance"
  vpc_id      = aws_vpc.main.id

  ingress {
    description = "SSH access from the administrator public IP"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = [var.ssh_allowed_cidr]
  }

  ingress {
    description     = "HTTP traffic from CloudFront origin-facing infrastructure"
    from_port       = 80
    to_port         = 80
    protocol        = "tcp"
    prefix_list_ids = [data.aws_ec2_managed_prefix_list.cloudfront_origin_facing.id]
  }

  egress {
    description = "Allow outbound traffic for application, updates and SSM"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${local.common_name}-ec2-sg"
  }
}

# Security group for the PostgreSQL RDS database.
resource "aws_security_group" "rds" {
  name        = "${local.common_name}-rds-sg"
  description = "Security group for the Conduit PostgreSQL database"
  vpc_id      = aws_vpc.main.id

  ingress {
    description     = "PostgreSQL access only from the application EC2 security group"
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [aws_security_group.ec2.id]
  }

  tags = {
    Name = "${local.common_name}-rds-sg"
  }
}
