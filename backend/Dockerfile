FROM golang:1.26-alpine AS compilar
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o /out/api ./cmd/api && CGO_ENABLED=0 go build -o /out/semilla ./cmd/semilla

FROM gcr.io/distroless/static-debian12
COPY --from=compilar /out/ /app/
USER nonroot
EXPOSE 8080
ENTRYPOINT ["/app/api"]
