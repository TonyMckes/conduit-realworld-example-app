
provider "aws" {
  region  = var.aws_region
  profile = "aws-learning-new"

  default_tags {
    tags = {
      Project     = "conduit-realworld"
      Environment = terraform.workspace
      ManagedBy   = "Terraform"
    }
  }
}
