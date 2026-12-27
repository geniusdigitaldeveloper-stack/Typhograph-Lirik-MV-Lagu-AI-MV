# Bina dari akar repo:  docker compose -f studio/docker-compose.yml up -d --build
FROM node:22-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv ffmpeg fonts-liberation \
    libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2 libpango-1.0-0 libcairo2 \
    && rm -rf /var/lib/apt/lists/*
RUN python3 -m venv /venv && /venv/bin/pip install --no-cache-dir torch torchaudio --index-url https://download.pytorch.org/whl/cpu
COPY studio/requirements.txt /tmp/requirements.txt
RUN /venv/bin/pip install --no-cache-dir -r /tmp/requirements.txt
RUN npm install -g hyperframes@0.10.23 && npx --yes hyperframes@0.10.23 browser ensure
WORKDIR /app
COPY . /app
ENV STUDIO_DATA=/data HYPERFRAMES_NO_TELEMETRY=1
VOLUME ["/data", "/root/.cache"]
EXPOSE 8765
CMD ["/venv/bin/python", "studio/studio.py", "--host", "0.0.0.0", "--tanpa-pelayar"]
