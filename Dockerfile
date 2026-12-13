FROM python:3.13-slim
RUN pip install --no-cache-dir numpy==2.3.5 scipy==1.16.3
WORKDIR /lab
COPY health-holding-horizontal.png charging.js charging.css focus.js focus.css guidance.js course-outline.pdf experiments.py test_experiments.py checks.js checks.css theme.css studio.css charts.js study.js engine.py verify.py server.py index.html cases.json lab.css lab.js plex-*.woff2 FONT-LICENSE.txt ./
USER 65534:65534
ENV OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
CMD ["python","server.py"]
