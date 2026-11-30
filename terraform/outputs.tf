
output "vpc_id" {
  description = "ID of the Conduit VPC"
  value       = aws_vpc.main.id
}

output "public_subnet_ids" {
  description = "IDs of the public subnets"
  value       = aws_subnet.public[*].id
}

output "private_subnet_ids" {
  description = "IDs of the private subnets"
  value       = aws_subnet.private[*].id
}

output "internet_gateway_id" {
  description = "ID of the Internet Gateway"
  value       = aws_internet_gateway.main.id
}

output "public_route_table_id" {
  description = "ID of the public route table"
  value       = aws_route_table.public.id
}

output "private_route_table_id" {
  description = "ID of the private route table"
  value       = aws_route_table.private.id
}

output "ec2_security_group_id" {
  description = "Security group ID for the application EC2 instance"
  value       = aws_security_group.ec2.id
}

output "rds_security_group_id" {
  description = "Security group ID for the PostgreSQL RDS database"
  value       = aws_security_group.rds.id
}

output "rds_db_subnet_group_name" {
  description = "DB subnet group name for the PostgreSQL database"
  value       = aws_db_subnet_group.main.name
}

output "ec2_iam_role_name" {
  description = "IAM role assigned to the Conduit EC2 instance"
  value       = aws_iam_role.ec2.name
}

output "ec2_instance_profile_name" {
  description = "Instance profile attached to the Conduit EC2 instance"
  value       = aws_iam_instance_profile.ec2.name
}

output "db_identifier" {
  description = "RDS PostgreSQL database identifier"
  value       = aws_db_instance.main.identifier
}

output "db_endpoint" {
  description = "RDS PostgreSQL endpoint"
  value       = aws_db_instance.main.address
}

output "db_port" {
  description = "RDS PostgreSQL port"
  value       = aws_db_instance.main.port
}

output "instance_id" {
  description = "ID of the Conduit application EC2 instance"
  value       = aws_instance.app.id
}

output "elastic_ip" {
  description = "Static public IPv4 address of the EC2 instance"
  value       = aws_eip.app.public_ip
}

output "instance_public_dns" {
  description = "Public DNS name of the EC2 instance"
  value       = aws_instance.app.public_dns
}

output "ec2_key_pair_name" {
  description = "AWS key pair name attached to the EC2 instance"
  value       = aws_key_pair.app.key_name
}

output "frontend_bucket" {
  description = "Name of the private frontend S3 bucket"
  value       = aws_s3_bucket.frontend.bucket
}

output "cloudfront_id" {
  description = "ID of the CloudFront distribution"
  value       = aws_cloudfront_distribution.main.id
}

output "cloudfront_url" {
  description = "HTTPS URL of the CloudFront distribution"
  value       = "https://${aws_cloudfront_distribution.main.domain_name}"
}

output "db_secret_name" {
  description = "Name of the database credentials secret"
  value       = aws_secretsmanager_secret.db.name
}

output "app_secret_name" {
  description = "Name of the application JWT secret"
  value       = aws_secretsmanager_secret.app.name
}
