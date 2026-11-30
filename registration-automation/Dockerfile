FROM python:3.13-slim

RUN apt-get update && apt-get install -y \
    curl \
    unzip \
    jq \
    bsdextrautils \
    && rm -rf /var/lib/apt/lists/*

# Install AWS CLI v2 from the official multi-arch installer
RUN ARCH=$(uname -m) && \
    curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-${ARCH}.zip" -o /tmp/awscliv2.zip && \
    unzip -q /tmp/awscliv2.zip -d /tmp && \
    /tmp/aws/install && \
    rm -rf /tmp/awscliv2.zip /tmp/aws

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY query_registrations.sh generate_charts.py ./
RUN chmod +x query_registrations.sh

# PDF output lands here — mount a host directory at /output to retrieve it
RUN mkdir /output
ENV OUTPUT_DIR=/output

ENTRYPOINT ["/app/query_registrations.sh"]
