client_max_body_size 6m;
server_tokens off;
add_header X-Frame-Options DENY always;
add_header Referrer-Policy no-referrer always;
add_header Permissions-Policy "microphone=(self), camera=(self)" always;
location / {
    proxy_pass http://studio:8000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_read_timeout 7300s;
    proxy_send_timeout 90s;
    proxy_buffering off;
}
location ~ ^/(docs|redoc|openapi.json) { return 404; }
