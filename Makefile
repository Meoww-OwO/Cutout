.PHONY: all setup build clean arch test coverage stress bench dev serve

all: build

setup:
	test -f .env || cp .env.example .env
	test -d node_modules || npm install --no-fund

build: setup
	cargo build --release --target wasm32-unknown-unknown
	npm run build

dev: setup
	npm run dev

clean:
	cargo clean
	rm -rf .next out dist public/runtime coverage tsconfig.tsbuildinfo next-env.d.ts

arch: setup
	cargo clippy --all-targets -- -D warnings
	npm run check

test: arch
	cargo test
	npm test

coverage:
	cargo llvm-cov --fail-under-lines 100 --fail-under-regions 100 --fail-under-functions 100
	npm run coverage

stress bench serve:
	@echo "$@ requires the image pipeline" >&2
	@exit 1
