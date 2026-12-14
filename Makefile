# Local development entry points. See CLAUDE.md "Commands".
#
# Targets appear phase by phase (docs/build-order.md); the frontend joined
# dev, build and lint in 0e.
#
# Recipes write $$DATABASE_URL (expanded by the shell), never $(DATABASE_URL)
# (expanded by make): make prints each recipe line before running it, so the
# second form would print the password.

# Local settings and secrets. Optional; see .env.example for the names.
# `export` with no arguments passes every variable to the commands below.
-include .env
export

# Which development database: DB=local (the container, default) or DB=dev
# (the madam-dev Supabase project). There is deliberately no option for
# production. The app itself only ever reads DATABASE_URL.
#
# Each database has two URLs, one per role (docs/tech-stack.md §5):
#   DATABASE_URL  the application role madam_app: the app, the tests and
#                 psql-app. Row Level Security applies to it.
#   MIGRATE_URL   the owner (madam locally, postgres on Supabase): goose and
#                 psql. It skips Row Level Security, so it sees every row.
# The local passwords are throwaway values, like madam:madam: the port is
# bound to 127.0.0.1 only.
DB ?= local
LOCAL_DATABASE_URL := postgres://madam_app:madam_app@127.0.0.1:5432/madam?sslmode=disable
LOCAL_MIGRATE_URL := postgres://madam:madam@127.0.0.1:5432/madam?sslmode=disable

# Supabase signs its certificates with its own root CA, which isn't in the
# system trust store. With sslmode=verify-full in a Supabase URL, pgx (in the
# app and in goose) and psql check the server against the file named by
# PGSSLROOTCERT. It's set only for Supabase: pgx reads that file even when
# sslmode=disable, so the local container shouldn't depend on it.
SUPABASE_CA := $(CURDIR)/backend/certs/supabase-root-2021-ca.crt

ifeq ($(DB),local)
  DATABASE_URL := $(LOCAL_DATABASE_URL)
  MIGRATE_URL := $(LOCAL_MIGRATE_URL)
else ifeq ($(DB),dev)
  ifeq ($(MADAM_DEV_DATABASE_URL),)
    $(error DB=dev needs MADAM_DEV_DATABASE_URL in .env)
  endif
  ifeq ($(MADAM_DEV_MIGRATE_URL),)
    $(error DB=dev needs MADAM_DEV_MIGRATE_URL in .env)
  endif
  DATABASE_URL := $(MADAM_DEV_DATABASE_URL)
  MIGRATE_URL := $(MADAM_DEV_MIGRATE_URL)
  PGSSLROOTCERT := $(SUPABASE_CA)
else
  $(error DB must be "local" or "dev", got "$(DB)")
endif

# Which Supabase project's Auth the server accepts tokens from. Locally that
# is always madam-dev, with either database: the local container has no Auth
# (docs/tech-stack.md §4). Not a secret, but it lives in .env beside the
# project's other addresses. Production's is a flag in `deploy`.
SUPABASE_URL := $(MADAM_DEV_SUPABASE_URL)
# That project's publishable key, which the server hands to the page
# (GET /api/config). Public by design, like the URL.
SUPABASE_PUBLISHABLE_KEY := $(MADAM_DEV_PUBLISHABLE_KEY)
# That project's secret key, for one request: deleting a user's login when
# she deletes her account (docs/tech-stack.md §4). A secret, unlike the two
# above: madam-dev's own, made for this, kept in .env. The server doesn't
# start without it. Production's comes from Secret Manager, in `deploy`.
SUPABASE_SECRET_KEY := $(MADAM_DEV_SECRET_KEY)

# The sign-up hook's two values (docs/tech-stack.md §4). The server doesn't
# start without them, so local runs get throwaway ones, like the local
# database passwords: nothing signs requests with this key, and no Supabase
# project is told this code. `?=` lets .env override them, for the day
# madam-dev's hook points at a tunnel to the laptop again. Production's come
# from Secret Manager, in `deploy`. The key is base64 for "local-hook-secret".
INVITE_CODE ?= local-invite-code
AUTH_HOOK_SECRET ?= v1,whsec_bG9jYWwtaG9vay1zZWNyZXQ=

# goose and sqlc are pinned in tools/go.mod and run with `go tool`. `-C`
# (which must be go's first flag) runs go inside tools/, hence absolute paths.
GOOSE := go -C $(CURDIR)/tools tool goose -dir $(CURDIR)/backend/migrations
SQLC := go -C $(CURDIR)/tools tool sqlc -f $(CURDIR)/backend/sqlc.yaml
export GOOSE_DRIVER := postgres

# golangci-lint is pinned as a binary, the way its docs recommend (not with
# `go tool`). Keep this version in sync with .github/workflows/ci.yml.
GOLANGCI_LINT_VERSION := v2.15.0
GOLANGCI_LINT := $(CURDIR)/bin/golangci-lint-$(GOLANGCI_LINT_VERSION)

# The frontend (docs/tech-stack.md §8). Node is pinned exactly in .nvmrc, which
# nvm and CI read; the Dockerfile's node: tag must say the same (CI checks).
NODE_VERSION := $(shell cat $(CURDIR)/.nvmrc)
# npm rewrites this file on every install, so it stands for "node_modules is
# current": make reruns `npm ci` only when package.json or the lockfile is
# newer than it, for example after a pull that changed dependencies.
FRONTEND_DEPS := $(CURDIR)/frontend/node_modules/.package-lock.json
# go:embed can't reach ../frontend, so the build is copied here
# (backend/internal/web). Gitignored, except the placeholder .gitkeep.
WEB_ASSETS := $(CURDIR)/backend/internal/web/assets

# Cloud Run deployment. Why each setting: docs/tech-stack.md §7.
GCP_PROJECT := madam-512309
GCP_REGION := europe-west1
IMAGE := $(GCP_REGION)-docker.pkg.dev/$(GCP_PROJECT)/madam/server
RUN_SERVICE_ACCOUNT := madam-run@$(GCP_PROJECT).iam.gserviceaccount.com
# `=`, not `:=`: git runs only when a target uses TAG.
TAG = $(shell git rev-parse --short HEAD)

# madam-prod's address (Project Settings -> Data API -> Project URL). Public:
# the page talks to it, and the CSP names it.
PROD_SUPABASE_URL := https://balzmfsjoxmlxfpmxmzq.supabase.co
# madam-prod's publishable key (Project Settings -> API Keys). Public too:
# the server sends it to every visitor. Never the secret key, which the
# server refuses to start with.
PROD_SUPABASE_PUBLISHABLE_KEY := sb_publishable_Q58xNNUCYX6OQflhmLvCSw_4kIzTt89

# Secret Manager secrets holding production connection URLs. The app's is
# pinned to a version, so changing it is a commit (docs/tech-stack.md §7).
DATABASE_URL_SECRET := madam-database-url:3
MIGRATE_URL_SECRET := madam-migrate-url
# The shared invite code and the sign-up hook's signing secret, pinned the
# same way. A new code is a new version, then a PR that moves the pin.
INVITE_CODE_SECRET := madam-invite-code:1
AUTH_HOOK_SECRET_SECRET := madam-auth-hook-secret:1
# madam-prod's secret key, for deleting a login (docs/tech-stack.md §4).
SUPABASE_SECRET_KEY_SECRET := madam-supabase-secret-key:1

# The first lines of `deploy` and `migrate-prod`: refuse uncommitted or
# untracked files, and anything but the latest commit on main, so production
# only ever gets what main holds. FETCH_HEAD is what `git fetch` just
# downloaded. $@ is the target's name, for the messages.
define require_latest_main
	@test -z "$$(git status --porcelain)" || { echo "$@: commit or stash your changes first" >&2; exit 1; }
	@git fetch --quiet origin main
	@test "$$(git rev-parse HEAD)" = "$$(git rev-parse FETCH_HEAD)" || { \
	  echo "$@: only the latest commit on main (HEAD $$(git rev-parse --short HEAD), main $$(git rev-parse --short FETCH_HEAD))" >&2; exit 1; }
endef

# The first line of the targets that run the server locally. $@ is the
# target's name.
define require_supabase_url
	@test -n "$$SUPABASE_URL" || { echo "$@: add MADAM_DEV_SUPABASE_URL to .env (see .env.example)" >&2; exit 1; }
	@test -n "$$SUPABASE_PUBLISHABLE_KEY" || { echo "$@: add MADAM_DEV_PUBLISHABLE_KEY to .env (see .env.example)" >&2; exit 1; }
	@test -n "$$SUPABASE_SECRET_KEY" || { echo "$@: add MADAM_DEV_SECRET_KEY to .env (see .env.example)" >&2; exit 1; }
endef

.PHONY: dev test test-integration lint build frontend check-node db-up db-down \
  db-reset image docker-run deploy sqlc migrate-up migrate-status migrate-new \
  migrate-prod psql psql-app browser-check

# The API and the Vite dev server together; open http://localhost:5173. Vite
# serves the page with instant reloads and passes /api/ to the server on
# 8080 (frontend/vite.config.ts). The server runs in the background, and is
# stopped when Vite stops (Ctrl+C). It's a built binary rather than `go run`,
# so $$! is the server itself, not the go command that started it.
ifeq ($(DB),local)
dev: db-up
endif
dev: check-node $(FRONTEND_DEPS)
	$(require_supabase_url)
	cd backend && go build -o ../bin/server ./cmd/server
	@./bin/server & server=$$!; \
	trap 'kill $$server 2>/dev/null' EXIT INT TERM; \
	cd frontend && npm run dev

# The Go tests, then the frontend's (node --test: plain functions only, no
# browser).
test: check-node $(FRONTEND_DEPS)
	cd backend && go test -race ./...
	cd frontend && npm test

# Also runs the tests that need a database, as the application role, like
# the server. They skip themselves when MADAM_TEST_DATABASE_URL is unset
# (plain `make test`). -count=1 because Go's test cache can't see the
# database. The local container is started and migrated first; with DB=dev
# the tests run against madam-dev as it is, and leave a few test rows there.
ifeq ($(DB),local)
test-integration: db-up migrate-up
endif
test-integration:
	cd backend && MADAM_TEST_DATABASE_URL="$$DATABASE_URL" go test -race -count=1 ./...

lint: $(GOLANGCI_LINT) check-node $(FRONTEND_DEPS)
	cd backend && $(GOLANGCI_LINT) run
	cd frontend && npm run lint

# The server binary with the frontend embedded.
build: frontend
	cd backend && go build -o ../bin/server ./cmd/server

# Type-checks and builds the frontend, then replaces what go:embed will pack
# with the new build (everything in WEB_ASSETS except .gitkeep).
frontend: check-node $(FRONTEND_DEPS)
	cd frontend && npm run typecheck && npm run build
	find $(WEB_ASSETS) -mindepth 1 ! -name .gitkeep -delete
	cp -R frontend/dist/. $(WEB_ASSETS)/

# `npm ci` installs exactly what package-lock.json says, after deleting
# node_modules. Install scripts are off (frontend/.npmrc).
$(FRONTEND_DEPS): frontend/package.json frontend/package-lock.json | check-node
	cd frontend && npm ci

# Refuses any Node but the one in .nvmrc. nvm doesn't switch by itself.
check-node:
	@test "$$(node --version 2>/dev/null)" = "v$(NODE_VERSION)" || { \
	  echo "check-node: Node $(NODE_VERSION) is required (.nvmrc), found $$(node --version 2>/dev/null || echo none). Run: nvm use" >&2; exit 1; }

# The production image, built and run locally for testing.
image:
	docker build -t madam-server:dev .

# With DB=local the container joins the Compose network and reaches Postgres
# by its service name. With DB=dev, `-e DATABASE_URL` copies the value from
# the environment, so it never appears on the command line. The other `-e`
# names are copied the same way.
ifeq ($(DB),local)
docker-run: image db-up
	$(require_supabase_url)
	docker run --rm -p 8080:8080 --network madam_default \
	  -e SUPABASE_URL -e SUPABASE_PUBLISHABLE_KEY -e SUPABASE_SECRET_KEY -e INVITE_CODE -e AUTH_HOOK_SECRET \
	  -e DATABASE_URL="postgres://madam_app:madam_app@postgres:5432/madam?sslmode=disable" madam-server:dev
else
docker-run: image
	$(require_supabase_url)
	docker run --rm -p 8080:8080 -e DATABASE_URL \
	  -e SUPABASE_URL -e SUPABASE_PUBLISHABLE_KEY -e SUPABASE_SECRET_KEY -e INVITE_CODE -e AUTH_HOOK_SECRET madam-server:dev
endif

# Builds, pushes and deploys the latest commit on main. CI runs this on every
# merge (.github/workflows/ci.yml); from the laptop it's the fallback for when
# Actions doesn't run (docs/tech-stack.md §7). It refuses uncommitted or
# untracked files and anything but the latest main, so the image tag (the
# commit hash) names exactly what runs, and that is what main holds.
#
# Public access is deliberately not a flag: it's the allUsers -> run.invoker
# binding on the service, set once. --allow-unauthenticated would re-set that
# policy on every deploy, which CI's deployer isn't allowed to do.
deploy:
	$(require_latest_main)
	docker build -t $(IMAGE):$(TAG) .
	docker push $(IMAGE):$(TAG)
	gcloud run deploy madam --project=$(GCP_PROJECT) --region=$(GCP_REGION) \
	  --image=$(IMAGE):$(TAG) \
	  --service-account=$(RUN_SERVICE_ACCOUNT) \
	  --set-secrets=DATABASE_URL=$(DATABASE_URL_SECRET),INVITE_CODE=$(INVITE_CODE_SECRET),AUTH_HOOK_SECRET=$(AUTH_HOOK_SECRET_SECRET),SUPABASE_SECRET_KEY=$(SUPABASE_SECRET_KEY_SECRET) \
	  --set-env-vars=SUPABASE_URL=$(PROD_SUPABASE_URL),SUPABASE_PUBLISHABLE_KEY=$(PROD_SUPABASE_PUBLISHABLE_KEY) \
	  --min-instances=0 --max-instances=2 \
	  --cpu=1 --memory=512Mi --concurrency=80 --timeout=30s \
	  --no-cpu-boost

# Starts the local Postgres and returns only once its healthcheck
# (pg_isready, in compose.yaml) passes. Never a fixed sleep.
db-up:
	docker compose up --detach --wait --wait-timeout 60

# Stops the container; the data volume is kept.
db-down:
	docker compose down

# Stops the container and deletes its data volume.
db-reset:
	docker compose down --volumes

# An interactive psql session on the selected database, as the owner. Also
# reads SQL from stdin: `echo 'SELECT 1' | make psql DB=dev`. The owner skips
# Row Level Security, so it sees every user's rows.
psql:
	@psql "$$MIGRATE_URL"

# The same as the application role, which sees what the app sees: without
# `SELECT set_config('madam.user_id', '<uuid>', false)` first, no rows at all.
psql-app:
	@psql "$$DATABASE_URL"

# The browser checks, against the server of `make docker-run` in another
# terminal (deploy/browser-check/README.md). Like `sh
# deploy/browser-check/run.sh`, plus the real passes: a test account from
# madam-dev logs in, onboards and saves days. That account is three values in .env
# (MADAM_CHECK_EMAIL, MADAM_CHECK_PASSWORD, MADAM_CHECK_USER_ID); without
# them the real passes are skipped.
#
# Onboarding happens once per account, so its rows are deleted first: from
# the LOCAL database only, whatever DB says. The id is passed to psql as a
# value (:'id'), never pasted into the SQL.
#
# They are deleted a second time before cycle-real.mjs and a third before
# stats-real.mjs: where her cycles begin depends on every row she has, so
# each of those passes starts from none. A fourth delete comes before
# settings-real.mjs: the app can't remove a time change, and AC-9 needs
# onboarding's time alone to start from. Last, delete-real.sh deletes a
# throwaway account of its own for real, made with madam-dev's admin API
# (the secret key) and never the test account. Each runs even when an
# earlier script failed, and any failure is the target's.
define delete_check_account
if [ -n "$$MADAM_CHECK_USER_ID" ]; then \
	  echo "DELETE FROM users WHERE id = :'id'::uuid;" | \
	    psql "$(LOCAL_MIGRATE_URL)" --quiet --no-psqlrc -v ON_ERROR_STOP=1 -v id="$$MADAM_CHECK_USER_ID" \
	  && echo "browser-check: the test account's rows in the local database are deleted"; \
	fi
endef
browser-check:
	@$(delete_check_account)
	@status=0; sh deploy/browser-check/run.sh || status=1; \
	{ $(delete_check_account); } && sh deploy/browser-check/run.sh "" cycle-real.mjs || status=1; \
	{ $(delete_check_account); } && sh deploy/browser-check/run.sh "" stats-real.mjs || status=1; \
	{ $(delete_check_account); } && sh deploy/browser-check/run.sh "" settings-real.mjs || status=1; \
	sh deploy/browser-check/delete-real.sh || status=1; \
	exit $$status

# Regenerates backend/internal/db from the migrations and the .sql queries.
# Run after touching either; never edit the generated files.
sqlc:
	$(SQLC) generate

# Locally (and in CI, which uses DB=local) it also gives madam_app its
# throwaway password. On Supabase the password is set by hand with psql's
# \password, never by a migration: the repository is public.
migrate-up:
	@GOOSE_DBSTRING="$$MIGRATE_URL" $(GOOSE) up
ifeq ($(DB),local)
	@psql "$$MIGRATE_URL" --quiet --no-psqlrc -v ON_ERROR_STOP=1 \
	  -c "ALTER ROLE madam_app PASSWORD 'madam_app'"
endif

migrate-status:
	@GOOSE_DBSTRING="$$MIGRATE_URL" $(GOOSE) status

# New numbered migration: make migrate-new NAME=create_entries
# -s numbers sequentially (00002) instead of by timestamp.
migrate-new:
	@test -n "$(NAME)" || { echo "usage: make migrate-new NAME=what_it_does" >&2; exit 1; }
	$(GOOSE) -s create $(NAME) sql

# Production migrations, from the laptop. Deliberately not a DB= value: it
# reads the owner URL from Secret Manager with your own gcloud login, keeps it
# in this one shell's memory, refuses it unless it verifies the certificate,
# shows the status and asks before changing anything. Only from the latest
# main: a schema change is the migration's PR, then this, then the code's PR
# (docs/tech-stack.md §6).
migrate-prod:
	$(require_latest_main)
	@export PGSSLROOTCERT="$(SUPABASE_CA)"; \
	url="$$(gcloud secrets versions access latest --secret=$(MIGRATE_URL_SECRET) --project=$(GCP_PROJECT))" || exit 1; \
	printf %s "$$url" | sh $(CURDIR)/deploy/check-db-url.sh || exit 1; \
	GOOSE_DBSTRING="$$url" $(GOOSE) status || exit 1; \
	printf 'Apply pending migrations to PRODUCTION? Type madam-prod to continue: '; \
	read -r answer; \
	test "$$answer" = madam-prod || { echo "migrate-prod: cancelled" >&2; exit 1; }; \
	GOOSE_DBSTRING="$$url" $(GOOSE) up

# The version is in the file name, so bumping GOLANGCI_LINT_VERSION installs
# the new binary on the next `make lint`.
$(GOLANGCI_LINT):
	curl -sSfL https://golangci-lint.run/install.sh | sh -s -- -b $(CURDIR)/bin/tmp $(GOLANGCI_LINT_VERSION)
	mv $(CURDIR)/bin/tmp/golangci-lint $@
	rmdir $(CURDIR)/bin/tmp
