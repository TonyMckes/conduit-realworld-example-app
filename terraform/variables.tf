variable "project_name" {
  description = "Name of the Conduit project"
  type        = string
  default     = "conduit-realworld"
}

variable "vpc_cidr" {
  description = "CIDR block for the project VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "availability_zones" {
  description = "Availability zones used by the infrastructure"
  type        = list(string)
  default     = ["ap-south-1a", "ap-south-1b"]
}

variable "public_subnet_cidrs" {
  description = "CIDR blocks for public subnets"
  type        = list(string)
  default     = ["10.0.1.0/24", "10.0.2.0/24"]
}

variable "private_subnet_cidrs" {
  description = "CIDR blocks for private subnets"
  type        = list(string)
  default     = ["10.0.11.0/24", "10.0.12.0/24"]
}

variable "db_engine_version" {
  description = "PostgreSQL engine version"
  type        = string
  default     = "16.15"
}

variable "db_parameter_family" {
  description = "RDS PostgreSQL parameter group family"
  type        = string
  default     = "postgres16"
}

variable "db_instance_class" {
  description = "RDS database instance class"
  type        = string
  default     = "db.t3.micro"
}

variable "db_allocated_storage_gb" {
  description = "Allocated RDS storage in GB"
  type        = number
  default     = 20
}

variable "db_name" {
  description = "Initial PostgreSQL database name"
  type        = string
  default     = "conduit"
}

variable "db_username" {
  description = "RDS master username"
  type        = string
  default     = "conduit_admin"
}

variable "db_backup_retention_days" {
  description = "Number of days to retain automated backups"
  type        = number
  default     = 1
}

variable "db_deletion_protection" {
  description = "Enable RDS deletion protection"
  type        = bool
  default     = false
}

variable "db_skip_final_snapshot" {
  description = "Skip the final snapshot when deleting the dev database"
  type        = bool
  default     = true
}

variable "secret_recovery_days" {
  description = "Secrets Manager recovery window in days"
  type        = number
  default     = 0
}
variable "aws_region" {
  description = "AWS region for the Conduit infrastructure"
  type        = string
  default     = "ap-south-1"
}

variable "instance_type" {
  description = "EC2 instance type for the Conduit application"
  type        = string
  default     = "t2.micro"
}

variable "ami_owner_id" {
  description = "Canonical Ubuntu AWS account ID"
  type        = string
  default     = "099720109477"
}

variable "ami_name_filter" {
  description = "Ubuntu 22.04 LTS AMI name filter"
  type        = string
  default     = "ubuntu/images/hvm-ssd/ubuntu-jammy-22.04-amd64-server-*"
}

variable "root_volume_size_gb" {
  description = "EC2 root EBS volume size in GB"
  type        = number
  default     = 20
}

variable "ssh_public_key_path" {
  description = "Local path to the EC2 SSH public key"
  type        = string
  default     = "C:/Users/Dhrumil/.ssh/conduit-dev.pub"
}

variable "ssh_allowed_cidr" {
  description = "Public IP allowed to connect to EC2 through SSH"
  type        = string
  default     = "123.201.15.171/32"
}
