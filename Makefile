.PHONY: help pre-commit screenshots

pre-commit:
	pre-commit install

screenshots:
	docker-compose run test bash -c "yarn && CI=true yarn test:screenshots -u"

help:
	@echo "Please use 'make <target>' where <target> is one of the following commands."
	@echo "Commands that are designed to be run in either the container or the host:"
	@echo "  pre-commit		installs pre-commit if you haven't done so yet"
	@echo "The following targets are available"
	@echo "screenshots       Regenerate screenshots"
	@echo "Check the Makefile to know exactly what each target is doing."

