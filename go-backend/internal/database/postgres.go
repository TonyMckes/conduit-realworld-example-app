package database

import (
	"database/sql"
	"fmt"
	"os"

	"github.com/joho/godotenv"
	_ "github.com/lib/pq"
)

var DB *sql.DB

func Init(envPath string) error {
	if err := godotenv.Load(envPath); err != nil {
		return fmt.Errorf("load environment file %s: %w", envPath, err)
	}

	host := os.Getenv("DEV_DB_HOSTNAME")
	user := os.Getenv("DEV_DB_USERNAME")
	password := os.Getenv("DEV_DB_PASSWORD")
	dbname := os.Getenv("DEV_DB_NAME")
	if host == "" || user == "" || password == "" || dbname == "" {
		return fmt.Errorf("database credentials are not fully set in the environment variables")
	}

	const port = "5432"
	dsn := fmt.Sprintf("host=%s port=%s user=%s password=%s dbname=%s sslmode=disable", host, port, user, password, dbname)
  db, err := sql.Open("postgres", dsn)
	
  if err != nil {
		return fmt.Errorf("open PostgreSQL connection: %w", err)
	}

	if err := db.Ping(); err != nil {
		db.Close()
		return fmt.Errorf("connect to PostgreSQL: %w", err)
	}

	DB = db
	return nil
}
