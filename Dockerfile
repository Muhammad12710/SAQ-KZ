FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 SAQ_HOST=0.0.0.0 SAQ_PROXY=1
WORKDIR /opt/saq
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd -u 10001 --no-create-home saq
COPY app.py feeds.py live.py regional.py ./
COPY static ./static
COPY --chown=saq:saq data/*.gz ./data/
RUN chown saq:saq data
USER 10001
EXPOSE 8765
HEALTHCHECK --interval=30s --timeout=5s CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8765/healthz',timeout=3)"
CMD ["python","app.py"]
