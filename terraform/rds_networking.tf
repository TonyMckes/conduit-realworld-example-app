
# RDS subnet group using private subnets across two Availability Zones.

resource "aws_db_subnet_group" "main" {
  name        = "${local.common_name}-db-subnet-group"
  description = "Private subnet group for the Conduit PostgreSQL database"

  subnet_ids = aws_subnet.private[*].id

  tags = {
    Name = "${local.common_name}-db-subnet-group"
  }
}
