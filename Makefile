.PHONY: all setup assets build clean arch test coverage stress bench dev serve audit large

all: build

setup:
	test -f .env || cp .env.example .env
	test -d node_modules || npm install --no-fund

assets: setup
	node tools/engine.mjs
	node tools/bundle.mjs

build: setup
	npm run build

dev: setup
	npm run dev

clean:
	cargo clean
	rm -rf .next .vitest out dist public/runtime coverage tsconfig.tsbuildinfo next-env.d.ts

arch: assets
	cargo clippy --all-targets -- -D warnings
	npm run check

test: build arch
	cargo test
	npm test
	npm run e2e

coverage: assets
	cargo llvm-cov --fail-under-lines 100 --fail-under-regions 100 --fail-under-functions 100
	npm run coverage

serve:
	node tools/serve.mjs

stress: assets
	node tests/fault/stress.mjs

large: build
	node tests/e2e/large.mjs

bench: assets
	node tools/portable.mjs
	node tests/bench/engine.mjs
	node tests/bench/motion.mjs

audit: setup
	npm audit
	cargo audit
