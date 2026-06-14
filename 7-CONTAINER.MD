# Running .NET / C# Inside Docker — A Guide for .NET Developers

> A slide-friendly, hands-on walk-through of using Docker as a .NET developer. Everything renders with inline Mermaid diagrams — no external images.

---

## Table of contents

- [Running .NET / C# Inside Docker — A Guide for .NET Developers](#running-net--c-inside-docker--a-guide-for-net-developers)
  - [Table of contents](#table-of-contents)
  - [1. Why containers for .NET developers?](#1-why-containers-for-net-developers)
  - [2. The Microsoft Container Registry (MCR)](#2-the-microsoft-container-registry-mcr)
  - [3. The .NET image family — pick the right one](#3-the-net-image-family--pick-the-right-one)
  - [4. Tag conventions](#4-tag-conventions)
  - [5. Demo — Hello World C# inside the container](#5-demo--hello-world-c-inside-the-container)
  - [6. One-liner version (no shell)](#6-one-liner-version-no-shell)
  - [7. A C# REPL inside a container](#7-a-c-repl-inside-a-container)
    - [One-liner — start a C# REPL in a container](#one-liner--start-a-c-repl-in-a-container)
    - [Step-by-step (if you want to see each piece)](#step-by-step-if-you-want-to-see-each-piece)
    - [Nicer alternative — `csharprepl`](#nicer-alternative--csharprepl)
    - [Why this matters](#why-this-matters)
  - [8. Mount your local project into the container](#8-mount-your-local-project-into-the-container)
  - [9. Run an ASP.NET Core API in a container](#9-run-an-aspnet-core-api-in-a-container)
  - [10. `dotnet watch` — hot reload inside Docker](#10-dotnet-watch--hot-reload-inside-docker)
  - [11. Multi-stage builds — the .NET pattern](#11-multi-stage-builds--the-net-pattern)
  - [12. Dockerfile — minimal console app](#12-dockerfile--minimal-console-app)
  - [13. Dockerfile — ASP.NET Core API](#13-dockerfile--aspnet-core-api)
  - [14. NuGet caching — make builds fast](#14-nuget-caching--make-builds-fast)
    - [1. Copy `*.csproj` first, then `restore`, then copy the rest](#1-copy-csproj-first-then-restore-then-copy-the-rest)
    - [2. BuildKit cache mounts (modern, even better)](#2-buildkit-cache-mounts-modern-even-better)
  - [15. Best practices for .NET in Docker](#15-best-practices-for-net-in-docker)
  - [16. Cheat sheet](#16-cheat-sheet)
  - [17. Key takeaways](#17-key-takeaways)

---

## 1. Why containers for .NET developers?

If you've spent years installing the .NET SDK, fighting global tool conflicts, or chasing "works on my machine" bugs between dev/CI/prod, containers solve a real problem:

- **Zero install on your host** — no SDK, no PATH surgery, no version juggling. `dotnet --version` doesn't even need to exist on your laptop.
- **Pinned toolchain** — the image *is* the toolchain. `sdk:8.0` means everyone — you, your CI runner, your prod server — is on the exact same compiler and runtime.
- **One artifact, anywhere** — the image you tested locally is byte-for-byte the same one that runs in production. No more "we have .NET 8.0.4 on dev but 8.0.10 on prod."
- **Side-by-side runtimes** — need to test .NET 6, .NET 8, and .NET 9 in parallel? Three containers, three minutes. No `global.json` gymnastics.
- **Multi-platform** — Microsoft publishes images for **Linux x64, Linux ARM64, Windows, macOS-via-Linux** — all from the same tag.

```mermaid
flowchart LR
    DEV["Your laptop<br/>(no SDK installed)"]
    SDK[("mcr.microsoft.com/<br/>dotnet/sdk:8.0")]
    CI["CI runner"]
    PROD["Production host"]
    SDK --> DEV
    SDK --> CI
    SDK --> PROD
    style SDK fill:#1f6feb,stroke:#0b3d91,color:#fff
```

---

## 2. The Microsoft Container Registry (MCR)

For .NET, the official images do **not** live on Docker Hub's top-level namespace. They live on **MCR** — `mcr.microsoft.com`.

```bash
docker container run -it --rm mcr.microsoft.com/dotnet/sdk:8.0
```

A few things to know:

- **No login required for public pulls.** MCR is a public, read-only mirror for Microsoft's official images.
- **One registry, many products.** `mcr.microsoft.com/dotnet/...`, `mcr.microsoft.com/mssql/...`, `mcr.microsoft.com/azure-cli`, etc.
- **You still tag with the MCR prefix.** Unlike Docker Hub, Docker won't auto-fill `mcr.microsoft.com` for you — write it out in full.

---

## 3. The .NET image family — pick the right one

Microsoft publishes several variants depending on what you actually need to do:

| Image                                       | What's inside                                           | Use when                                                                       |
| ------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **`mcr.microsoft.com/dotnet/sdk`**          | Full SDK — compiler, build tools, `dotnet` CLI, runtime | **Building / developing / running C# code** (this is what you want for a demo) |
| **`mcr.microsoft.com/dotnet/runtime`**      | Just the .NET runtime                                   | Running an **already-built** console / worker app                              |
| **`mcr.microsoft.com/dotnet/aspnet`**       | Runtime + ASP.NET Core                                  | Running a **web API** / web app                                                |
| **`mcr.microsoft.com/dotnet/runtime-deps`** | OS dependencies only, no .NET                           | Running a **self-contained** published app (single-file, AOT)                  |
| **`mcr.microsoft.com/dotnet/monitor`**      | Diagnostics sidecar                                     | Capturing dumps/traces from a running app                                      |

> Rule of thumb: **build with `sdk`, ship with `runtime` or `aspnet`.**

Approximate sizes (Linux/amd64, .NET 8):

| Image                     | Size    |
| ------------------------- | ------- |
| `sdk:8.0`                 | ~700 MB |
| `sdk:8.0-alpine`          | ~400 MB |
| `aspnet:8.0`              | ~220 MB |
| `aspnet:8.0-alpine`       | ~110 MB |
| `runtime:8.0-alpine`      | ~85 MB  |
| `runtime-deps:8.0-alpine` | ~15 MB  |

That gap — `sdk` ≈ 700 MB vs `runtime-deps` ≈ 15 MB — is exactly why **multi-stage builds** (§11) are the standard pattern for production .NET images.

---

## 4. Tag conventions

```text
mcr.microsoft.com/dotnet/sdk:8.0              # .NET 8 SDK on Debian
mcr.microsoft.com/dotnet/sdk:8.0-alpine       # smaller, on Alpine
mcr.microsoft.com/dotnet/sdk:8.0-jammy        # Ubuntu 22.04 LTS
mcr.microsoft.com/dotnet/sdk:8.0-nanoserver   # Windows Server Nano
mcr.microsoft.com/dotnet/sdk:9.0              # .NET 9
mcr.microsoft.com/dotnet/aspnet:8.0-chiseled  # "chiseled" — distroless-style, smallest
```

Anatomy of a typical tag:

```text
sdk : 8.0 - alpine3.20 - amd64
 ▲    ▲       ▲           ▲
 │    │       │           └── architecture (often implicit via manifest list)
 │    │       └────────────── base OS
 │    └────────────────────── .NET major.minor
 └─────────────────────────── image family
```

> 💡 **Pin major.minor** (`8.0`) in dev, **pin to a digest** (`@sha256:…`) in production. `latest` follows whatever Microsoft ships next — fine for experimentation, bad for reproducibility.

---

## 5. Demo — Hello World C# inside the container

Start a throwaway SDK container:

```bash
docker container run -it --rm mcr.microsoft.com/dotnet/sdk:8.0
```

`--rm` auto-deletes the container the moment you exit, so you don't pile up stopped ones.

Inside the container:

```bash
mkdir hello && cd hello
dotnet new console     # scaffolds a minimal C# console app
dotnet run             # builds + runs → prints "Hello, World!"
```

You'll see `Hello, World!` printed — that's a full .NET build + run, happening entirely inside the container. Nothing was installed on your host.

```mermaid
sequenceDiagram
    autonumber
    participant U as You
    participant D as Docker
    participant C as Container (sdk:8.0)
    U->>D: docker run -it --rm mcr.microsoft.com/dotnet/sdk:8.0
    D->>C: start container with dotnet CLI
    U->>C: dotnet new console
    C-->>U: Program.cs + .csproj scaffolded
    U->>C: dotnet run
    C->>C: restore + build + run
    C-->>U: "Hello, World!"
    U->>C: exit
    D->>D: --rm → container removed
```

---

## 6. One-liner version (no shell)

If you just want to verify everything works without entering the container:

```bash
docker container run --rm mcr.microsoft.com/dotnet/sdk:8.0 \
  bash -c "mkdir /tmp/h && cd /tmp/h && dotnet new console -o . && dotnet run"
```

Same result — full build + run — in a single line. Great for CI smoke tests and demos.

---

## 7. A C# REPL inside a container

The official .NET SDK image doesn't ship with a REPL out of the box. To get a **REPL** where you can type `Console.WriteLine("hi")` and immediately see the result, you install a small .NET tool called **`dotnet-script`**.

### One-liner — start a C# REPL in a container

```bash
docker container run -it --rm mcr.microsoft.com/dotnet/sdk:8.0 bash -c \
 "dotnet tool install -g dotnet-script && export PATH=\$PATH:/root/.dotnet/tools && dotnet script"
```

**What this does:**

1. Starts a throwaway SDK container (`--rm` cleans it up on exit).
2. Installs the **`dotnet-script`** global tool inside it.
3. Adds the global tools folder to `PATH`.
4. Launches the REPL.

You'll land at a prompt that looks like:

```text
> 
```

Type C# directly:

```csharp
> Console.WriteLine("Hello from inside Docker!");
Hello from inside Docker!

> var x = 2 + 3;
> x
5

> Enumerable.Range(1, 5).Sum()
15
```

Exit with `#exit` or `Ctrl-D`.

### Step-by-step (if you want to see each piece)

```bash
docker container run -it --rm mcr.microsoft.com/dotnet/sdk:8.0
```

Then inside the container:

```bash
dotnet tool install -g dotnet-script
export PATH="$PATH:/root/.dotnet/tools"
dotnet script
```

### Nicer alternative — `csharprepl`

A more modern, prettier REPL (syntax coloring, IntelliSense-style completion):

```bash
docker container run -it --rm mcr.microsoft.com/dotnet/sdk:8.0 bash -c \
 "dotnet tool install -g csharprepl && export PATH=\$PATH:/root/.dotnet/tools && csharprepl"
```

Same idea, friendlier interface.

### Why this matters

A REPL is the fastest way to **experiment with the language** — try a LINQ query, test a regex, check string formatting — without scaffolding a whole project. For demos, learning, or quickly verifying *"does this C# expression do what I think it does?"*, the REPL inside a throwaway container is hard to beat: **no install on your host, no clutter, gone the second you exit.**

---

## 8. Mount your local project into the container

REPLs are great for exploration, but you'll usually want to work on a **real project** that lives on your laptop. Use **`-v`** (volume / bind mount) to make a host folder visible inside the container:

```bash
# from the root of your .NET solution on the host
docker container run -it --rm \
  -v "$PWD":/src \
  -w /src \
  mcr.microsoft.com/dotnet/sdk:8.0
```

| Flag             | Meaning                                                           |
| ---------------- | ----------------------------------------------------------------- |
| `-v "$PWD":/src` | Bind-mount the current host folder at `/src` inside the container |
| `-w /src`        | Set `/src` as the container's working directory                   |

Now `dotnet restore`, `dotnet build`, `dotnet run`, `dotnet test` inside the container all act on **your real source code**:

```bash
dotnet restore
dotnet build
dotnet test
dotnet run --project src/MyApi
```

```mermaid
flowchart LR
    HOST["Host filesystem<br/>C:\repos\MyApi"]
    MOUNT["bind mount<br/>-v $PWD:/src"]
    CTR["Container /src<br/>(same files)"]
    HOST <--> MOUNT <--> CTR
    style MOUNT fill:#8957e5,stroke:#4b2a87,color:#fff
```

> 💡 On Windows PowerShell use `${PWD}` instead of `$PWD`. On `cmd.exe` use `%cd%`.

---

## 9. Run an ASP.NET Core API in a container

Scaffold a Web API and run it inside a container in one shot:

```bash
docker container run -it --rm \
  -p 8080:8080 \
  -v "$PWD":/src \
  -w /src \
  -e ASPNETCORE_URLS=http://+:8080 \
  mcr.microsoft.com/dotnet/sdk:8.0 \
  bash -c "dotnet new webapi -o Api && cd Api && dotnet run"
```

What each flag does:

| Flag                               | Why                                                                          |
| ---------------------------------- | ---------------------------------------------------------------------------- |
| `-p 8080:8080`                     | Map host port 8080 → container port 8080                                     |
| `-e ASPNETCORE_URLS=http://+:8080` | Tell Kestrel to bind to all interfaces on 8080 (not the default `5000/5001`) |
| `-v "$PWD":/src`                   | Persist the scaffolded project on the host so you can edit it after          |
| `-w /src`                          | Work from the mounted folder                                                 |

Then open <http://localhost:8080/weatherforecast> in your browser — the API is responding **from inside the container**, served on **your host's port 8080**.

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant H as Host:8080
    participant K as Kestrel (container:8080)
    B->>H: GET /weatherforecast
    H->>K: forwarded via -p 8080:8080
    K-->>H: 200 OK [json]
    H-->>B: rendered
```

> ⚠️ **Bind to `+` (all interfaces), not `localhost`.** Inside a container, `localhost` means *the container's loopback*, which is unreachable from the host. Using `http://+:8080` (or `0.0.0.0:8080`) lets the published port actually receive traffic.

---

## 10. `dotnet watch` — hot reload inside Docker

The same setup, but with **hot reload** — edit a file on your host, and the API restarts inside the container automatically:

```bash
docker container run -it --rm \
  -p 8080:8080 \
  -v "$PWD":/src \
  -w /src/Api \
  -e ASPNETCORE_URLS=http://+:8080 \
  -e DOTNET_USE_POLLING_FILE_WATCHER=1 \
  mcr.microsoft.com/dotnet/sdk:8.0 \
  dotnet watch run
```

Two extras vs. §9:

- **`dotnet watch run`** instead of `dotnet run` — rebuild + restart on file changes.
- **`DOTNET_USE_POLLING_FILE_WATCHER=1`** — bind mounts on Mac/Windows don't always propagate `inotify` events, so `dotnet watch` needs polling to detect host-side edits reliably.

Now: edit a `.cs` file on your host → Kestrel restarts inside the container → refresh your browser → see the change. Exactly the dev loop you'd have natively, with **none of the SDK installed on your host**.

---

## 11. Multi-stage builds — the .NET pattern

`sdk:8.0` is ~700 MB. `aspnet:8.0-alpine` is ~110 MB. You don't want to ship the compiler to production — but you do need it to build. The answer is a **multi-stage build**:

```mermaid
flowchart LR
    subgraph BUILD["Stage 1: build (sdk image)"]
        S1[restore] --> S2[publish]
    end
    subgraph FINAL["Stage 2: final (aspnet image)"]
        F1[copy published output] --> F2[ENTRYPOINT dotnet App.dll]
    end
    BUILD -- "COPY --from=build /app/publish ." --> FINAL
    style BUILD fill:#1f6feb,stroke:#0b3d91,color:#fff
    style FINAL fill:#2ea043,stroke:#1a6b2b,color:#fff
```

- **Stage 1 (`sdk`)** does the heavy lifting: `dotnet restore`, `dotnet publish`. All the build tools, NuGet caches, intermediate `obj/`/`bin/` folders live here.
- **Stage 2 (`aspnet` or `runtime`)** starts from a tiny base and **only copies the published output**. The compiler, NuGet caches, and source code never reach production.

Result: your final image is **~100 MB instead of ~700 MB**, with a smaller attack surface and faster pulls.

---

## 12. Dockerfile — minimal console app

For a console / worker app:

```dockerfile
# syntax=docker/dockerfile:1.7

# ---------- Stage 1: build ----------
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Copy csproj first so NuGet restore is cached when only code changes
COPY *.csproj ./
RUN dotnet restore

# Now copy everything else and publish
COPY . .
RUN dotnet publish -c Release -o /app/publish --no-restore

# ---------- Stage 2: final ----------
FROM mcr.microsoft.com/dotnet/runtime:8.0-alpine AS final
WORKDIR /app
COPY --from=build /app/publish .

ENTRYPOINT ["dotnet", "MyConsoleApp.dll"]
```

Build & run:

```bash
docker image build -t my-console:1.0 .
docker container run --rm my-console:1.0
```

---

## 13. Dockerfile — ASP.NET Core API

For a web API, the only differences are the **final base image** (`aspnet` instead of `runtime`) and **publishing port 8080**:

```dockerfile
# syntax=docker/dockerfile:1.7

# ---------- Stage 1: build ----------
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

COPY *.csproj ./
RUN dotnet restore

COPY . .
RUN dotnet publish -c Release -o /app/publish --no-restore /p:UseAppHost=false

# ---------- Stage 2: final ----------
FROM mcr.microsoft.com/dotnet/aspnet:8.0-alpine AS final
WORKDIR /app
COPY --from=build /app/publish .

ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080

# Don't run as root in production
RUN addgroup -S app && adduser -S app -G app
USER app

ENTRYPOINT ["dotnet", "MyApi.dll"]
```

Build & run:

```bash
docker image build -t my-api:1.0 .
docker container run -d -p 8080:8080 --name api my-api:1.0
curl http://localhost:8080/healthz
```

Key details:

- **`USER app`** — never run a production container as `root`. Alpine's `adduser -S` creates a system user with no password.
- **`EXPOSE 8080`** documents the port; **`-p 8080:8080`** actually publishes it.
- **`/p:UseAppHost=false`** skips the platform-specific native host launcher on publish — smaller output, and you launch with `dotnet App.dll` anyway.

---

## 14. NuGet caching — make builds fast

The single biggest perf killer in Docker .NET builds is **re-running `dotnet restore` on every code change**. Two tricks:

### 1. Copy `*.csproj` first, then `restore`, then copy the rest

That's what the Dockerfiles above already do. Docker caches each layer — if your `csproj` didn't change, `restore` is reused from cache, even when you edit `Program.cs`.

### 2. BuildKit cache mounts (modern, even better)

With `# syntax=docker/dockerfile:1.7` enabled (BuildKit), you can keep the NuGet package cache between builds:

```dockerfile
RUN --mount=type=cache,target=/root/.nuget/packages \
    dotnet restore
```

Now NuGet packages are persisted in BuildKit's cache, not in the image layer. First build downloads them, every subsequent build is near-instant — **even after `docker builder prune`** on the image cache.

```bash
DOCKER_BUILDKIT=1 docker image build -t my-api:1.0 .
# (BuildKit is on by default in recent Docker — this just makes it explicit)
```

---

## 15. Best practices for .NET in Docker

A short opinionated list, in priority order:

1. **Always use multi-stage builds.** `sdk` to build, `aspnet`/`runtime` to ship. Never ship the SDK to production.
2. **Pin major.minor in your Dockerfile, pin digests in deployment manifests.** `sdk:8.0` for dev; `aspnet:8.0@sha256:…` for prod.
3. **Bind Kestrel to `+:<port>`**, not `localhost`. Otherwise `-p` has nothing to forward to.
4. **Use the `-alpine` or `-chiseled` final images** unless you need glibc-only native libraries. Smaller = faster to pull, fewer CVEs.
5. **Run as a non-root user** in the final stage (`USER app`).
6. **`.dockerignore` is mandatory** — exclude `bin/`, `obj/`, `.vs/`, `.git/`, `**/node_modules/`. Without it you bake gigabytes of junk into the build context.
7. **Copy `*.csproj` and `restore` before copying the rest** — keeps NuGet restore cached.
8. **Add a `HEALTHCHECK`** so orchestrators (Compose, Swarm, K8s) know when your app is actually ready, not just running.
9. **Log to stdout**, not to files. Use Serilog/`ILogger` with a console sink; let the platform collect logs.
10. **Use environment variables for config** (`ASPNETCORE_ENVIRONMENT`, connection strings) and inject them with `-e`. Never bake secrets into the image.

Example `.dockerignore`:

```text
**/bin
**/obj
**/.vs
**/.idea
**/*.user
.git
.gitignore
.dockerignore
Dockerfile
docker-compose*.yml
README.md
```

Example `HEALTHCHECK` in a Dockerfile:

```dockerfile
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://localhost:8080/healthz || exit 1
```

---

## 16. Cheat sheet

| Command                                                                       | What it does                               |
| ----------------------------------------------------------------------------- | ------------------------------------------ |
| `docker run -it --rm mcr.microsoft.com/dotnet/sdk:8.0`                        | Drop into a throwaway SDK shell            |
| `docker run --rm mcr.microsoft.com/dotnet/sdk:8.0 dotnet --info`              | Print SDK info, then exit                  |
| `docker run -it --rm -v "$PWD":/src -w /src mcr.microsoft.com/dotnet/sdk:8.0` | SDK shell on **your** source code          |
| `docker run -it --rm … dotnet script`                                         | C# REPL (with `dotnet-script` installed)   |
| `docker run -it --rm … csharprepl`                                            | Modern C# REPL                             |
| `dotnet new console -o App`                                                   | Scaffold a console app                     |
| `dotnet new webapi -o Api`                                                    | Scaffold an ASP.NET Core Web API           |
| `dotnet new sln && dotnet sln add **/*.csproj`                                | Wire projects into a solution              |
| `dotnet restore`                                                              | Restore NuGet packages                     |
| `dotnet build`                                                                | Build (Debug by default)                   |
| `dotnet publish -c Release -o /app/publish`                                   | Build + collect output for shipping        |
| `dotnet test`                                                                 | Run xUnit/NUnit/MSTest tests               |
| `dotnet watch run`                                                            | Hot-reload run (use polling in containers) |
| `docker build -t my-api:1.0 .`                                                | Build the image                            |
| `docker run -d -p 8080:8080 --name api my-api:1.0`                            | Run the API in the background              |
| `docker logs -f api`                                                          | Stream stdout/stderr from Kestrel          |
| `docker exec -it api sh`                                                      | Open a shell inside the running container  |
| `docker stop api && docker rm api`                                            | Tear it down                               |

---

## 17. Key takeaways

1. **MCR (`mcr.microsoft.com/dotnet/...`)** is where the official .NET images live — always write the full prefix.
2. **Build with `sdk`, ship with `aspnet` or `runtime`.** Multi-stage builds cut your image from ~700 MB to ~100 MB.
3. **`--rm`** + the SDK image gives you a zero-install C# / `dotnet` CLI on any machine that has Docker.
4. For a REPL, install **`dotnet-script`** or **`csharprepl`** as a global tool inside a throwaway SDK container.
5. **`-v "$PWD":/src -w /src`** bind-mounts your real project into the container so the dev loop feels native.
6. For ASP.NET Core, **bind Kestrel to `+:<port>`** and publish with `-p`. `localhost` inside a container is unreachable from the host.
7. **`dotnet watch run` + `DOTNET_USE_POLLING_FILE_WATCHER=1`** gives you hot reload across the bind mount.
8. Keep **`*.csproj` and `restore` as their own layer** (and add BuildKit cache mounts for `/root/.nuget/packages`) — that's where build speed comes from.
9. In production: **non-root user**, **`HEALTHCHECK`**, **digest-pinned base image**, **stdout logging**, **env-var config**.
10. **`.dockerignore`** is not optional. Without it, `bin/`, `obj/`, and `.git/` end up in every build context.
