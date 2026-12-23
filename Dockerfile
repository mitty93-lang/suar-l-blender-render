FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends blender python3 python3-numpy ca-certificates && rm -rf /var/lib/apt/lists/*
RUN blender -b -t 1 --python-exit-code 1 --python-expr "import numpy; import io_scene_gltf2.blender.exp.gltf2_blender_export"
WORKDIR /app
COPY scene.py server.py engine.py pipeline.json ./
ENV PYTHONUNBUFFERED=1
RUN mkdir /app/output && chown -R 10001:10001 /app
USER 10001
CMD ["python3","server.py"]
