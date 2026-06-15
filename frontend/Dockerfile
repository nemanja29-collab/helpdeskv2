FROM node:20-alpine AS build

WORKDIR /app
COPY package.json .
RUN npm install

COPY public ./public
COPY src ./src

ARG REACT_APP_ADMIN_PASSWORD=changeme
ENV REACT_APP_ADMIN_PASSWORD=$REACT_APP_ADMIN_PASSWORD
ENV REACT_APP_API_URL=/api

RUN npm run build

FROM nginx:alpine
COPY --from=build /app/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
