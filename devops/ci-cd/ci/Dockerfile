ARG VERSION=3.14-slim-trixie
FROM python:${VERSION}

WORKDIR /work

COPY --chmod=0755 ./tools/devops/* .
COPY ./requirements.txt .
RUN pip3 install -r ./requirements.txt

ENTRYPOINT ["python3", "test_availability.py"]
