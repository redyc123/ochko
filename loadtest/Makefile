USERS ?= 100
LOOPS ?= 200
RAMP ?= 20
STEP ?= 15
RESULTS ?= ../results
PLAN := route.jmx

.PHONY: help up loadtest hill report

help:
	@echo 'make up                         Запустить ранее подготовленный стенд'
	@echo 'make loadtest                   100 пользователей × 200 запросов, разгон 20 с'
	@echo 'make loadtest USERS=25 LOOPS=50 RAMP=5'
	@echo 'make hill                       Горка до USERS пользователей, ступень STEP секунд'
	@echo 'make report                     Открыть последний отчёт Make в браузере'

up:
	docker start ochko-osrm
	docker compose -f compose.yaml up -d --wait

hill: RUN_NAME = hill-$(USERS)u-$(STEP)s
loadtest: RUN_NAME = route-$(USERS)u-$(LOOPS)x-$(RAMP)s

loadtest hill:
	@set -eu; \
	for n in "$(USERS)" "$(LOOPS)" "$(RAMP)"; do \
		case "$$n" in ''|*[!0-9]*) echo 'Параметры должны быть целыми числами' >&2; exit 2;; esac; \
	done; \
	if [ "$(USERS)" -lt 1 ] || [ "$(LOOPS)" -lt 1 ]; then echo 'USERS и LOOPS должны быть больше нуля' >&2; exit 2; fi; \
	mkdir -p "$(RESULTS)"; \
	run=$$(mktemp -d "$(RESULTS)/$(RUN_NAME)-XXXXXX"); \
	plan="$(PLAN)"; \
	if [ "$@" = hill ]; then \
		plan="$$run/hill.jmx"; \
		python3 hill.py "$(PLAN)" "$$plan" "$(USERS)" "$(STEP)"; \
	fi; \
	echo "Результаты: $$run"; \
	jmeter -n -t "$$plan" -Jusers=$(USERS) -Jloops=$(LOOPS) -Jramp=$(RAMP) \
		-Jjmeter.reportgenerator.overall_granularity=1000 -Jsample_variables=route_id -l "$$run/samples.jtl" -j "$$run/jmeter.log" -e -o "$$run/report"; \
	test -s "$$run/report/index.html"; \
	ln -sfnT "$$(basename "$$run")/report" "$(RESULTS)/latest-loadtest"; \
	echo "HTML-отчёт: $$run/report/index.html"

report:
	@test -s "$(RESULTS)/latest-loadtest/index.html" || { echo 'Сначала выполни make loadtest'; exit 1; }
	@xdg-open "$(RESULTS)/latest-loadtest/index.html"
