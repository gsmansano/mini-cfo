.PHONY: help install dev dev+ dev-db dev-api dev-web db-reset demo-seed demo-clear categories down down+ down-api down-web logs

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-15s\033[0m %s\n", $$1, $$2}'

install: ## Install dependencies across all workspaces
	npm install

dev: ## Start the full development stack (DB, API, Web)
	npm run dev

dev-db: ## Start only the database container
	npm run dev:db

dev-api: ## Start only the API container
	npm run dev:api

dev+: ## Start only the API and Web containers
	npm run dev:app

dev-web: ## Start only the Web container
	npm run dev:web

db-reset: ## Purge database, run migrations, and execute the python seed pipeline
	npm run db:reset

demo-seed: ## Add fake demo entries to the dev business, or to the demo business BUSINESS=<id> (database must be up)
	.venv/bin/python3 scripts/seed_demo_data.py $(if $(BUSINESS),--business $(BUSINESS))

demo-clear: ## Remove only the fake demo entries and categories (same BUSINESS=<id> as demo-seed)
	.venv/bin/python3 scripts/seed_demo_data.py --clear $(if $(BUSINESS),--business $(BUSINESS))

categories: ## Add categories from FILE=<json> to BUSINESS=<id>; a dry run unless APPLY=1
	.venv/bin/python3 scripts/seed_categories.py --business $(BUSINESS) --file $(FILE) $(if $(APPLY),--apply)

down: ## Stop and remove all containers and networks
	docker compose --profile dev down

down+: ## Stop and remove only the API and Web containers
	docker compose --profile dev rm -s -f api web

down-api: ## Stop and remove only the API container
	docker compose --profile dev rm -s -f api

down-web: ## Stop and remove only the Web container
	docker compose --profile dev rm -s -f web

logs: ## Tail logs for only db, api, and web containers
	docker compose --profile dev logs -f db api web
