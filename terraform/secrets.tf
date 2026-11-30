# Generate a secure JWT signing key.
resource "random_password" "jwt" {
  length  = 48
  special = false
}

# Database credentials secret.
resource "aws_secretsmanager_secret" "db" {
  name                    = "conduit/${local.environment}/db"
  recovery_window_in_days = var.secret_recovery_days

  tags = {
    Name = "conduit-${local.environment}-db-secret"
  }
}

# Database credentials secret value.
resource "aws_secretsmanager_secret_version" "db" {
  secret_id = aws_secretsmanager_secret.db.id

  secret_string = jsonencode({
    username = var.db_username
    password = random_password.db.result
    host     = aws_db_instance.main.address
    port     = aws_db_instance.main.port
    dbname   = var.db_name
  })
}

# Application secret.
resource "aws_secretsmanager_secret" "app" {
  name                    = "conduit/${local.environment}/app"
  recovery_window_in_days = var.secret_recovery_days

  tags = {
    Name = "conduit-${local.environment}-app-secret"
  }
}

# Application secret value.
resource "aws_secretsmanager_secret_version" "app" {
  secret_id = aws_secretsmanager_secret.app.id

  secret_string = jsonencode({
    JWT_KEY = random_password.jwt.result
  })
}