#!/bin/sh
# Starts a real S3 server on port 9000 for the tests. The keys in test-bucket.json are for this computer only.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
docker run -d --name bucket -p 127.0.0.1:9000:9000 -v "$here/test-bucket.json:/etc/s3.json:ro" chrislusf/seaweedfs:4.59 server -dir=/data -s3 -s3.port=9000 -s3.config=/etc/s3.json -master.volumeSizeLimitMB=64 >/dev/null
for _ in $(seq 60); do
  if curl -sf -o /dev/null localhost:9000/healthz; then exit 0; fi
  sleep 1
done
docker logs --tail 40 bucket
exit 1
