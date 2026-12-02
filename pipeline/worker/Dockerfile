FROM ocr-test
RUN pip install --no-cache-dir "psycopg[binary]==3.2.*"
COPY articles.py two_step.py edition.py filename.py review.py ocr_cache.py split_cols.py worker.py /app/
WORKDIR /app
CMD ["python", "-u", "worker.py"]
