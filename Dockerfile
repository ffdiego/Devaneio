# Telas
FROM node:24-slim AS client
WORKDIR /src/client
COPY Devaneio/client/package.json Devaneio/client/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY Devaneio/client/ ./
RUN npm run build

# Servidor
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS server
WORKDIR /src
COPY Devaneio/Devaneio.csproj ./
RUN dotnet restore
COPY Devaneio/ ./
COPY --from=client /src/wwwroot ./wwwroot
RUN dotnet publish --no-restore -c Release -o /app -p:SkipClient=true

# Só o necessário para rodar
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=server /app ./
ENV ASPNETCORE_HTTP_PORTS="" Devaneio__OpenBrowserOnStart=false
USER $APP_UID
EXPOSE 5079
ENTRYPOINT ["dotnet", "Devaneio.dll", "--urls", "http://0.0.0.0:5079"]
