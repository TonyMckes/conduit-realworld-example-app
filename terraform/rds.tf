
# Generate a secure PostgreSQL master password.
resource "random_password" "db" {
  length           = 24
  special          = true
  override_special = "-_=+()[]{}<>:?!"
}

# Custom PostgreSQL parameter group.
resource "aws_db_parameter_group" "postgres" {
  name   = "${local.common_name}-pg"
  family = var.db_parameter_family

  parameter {
    name         = "rds.force_ssl"
    value        = "0"
    apply_method = "pending-reboot"
  }

  tags = {
    Name = "${local.common_name}-pg"
  }
}

# PostgreSQL database instance.
resource "aws_db_instance" "main" {
  identifier     = "${local.common_name}-db"
  engine         = "postgres"
  engine_version = var.db_engine_version
  instance_class = var.db_instance_class

  allocated_storage = var.db_allocated_storage_gb
  storage_encrypted = true

  db_name  = var.db_name
  username = var.db_username
  password = random_password.db.result

  db_subnet_group_name   = aws_db_subnet_group.main.name
  parameter_group_name   = aws_db_parameter_group.postgres.name
  vpc_security_group_ids = [aws_security_group.rds.id]

  publicly_accessible = false
  multi_az            = false

  backup_retention_period = var.db_backup_retention_days

  deletion_protection = var.db_deletion_protection
  skip_final_snapshot = var.db_skip_final_snapshot

  final_snapshot_identifier = "${local.common_name}-db-final"

  apply_immediately = true

  tags = {
    Name = "${local.common_name}-db"
  }
}
