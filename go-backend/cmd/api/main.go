package main

import (
	"log"
  "net/http"
	"github.com/go-chi/chi/v5"
	"conduit-go/internal/database"
)

func main() {
	if err := database.Init(".env"); err != nil {
		log.Fatal(err)
	}
	log.Println("Connected to PostgreSQL")
  
  router := chi.NewRouter()
  
  router.Get("/health", func(w http.ResponseWriter, r *http.Request) {
    _, _ = w.Write([]byte("fookin hell man it's working"))
  })
  
  if err := http.ListenAndServe(":3001", router); err != nil {
	  log.Printf("HTTP server stopped: %v", err)
  }

	defer database.DB.Close()
}