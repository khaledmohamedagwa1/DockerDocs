#  Docker Images 


---

## Table of contents

- [Docker Images](#docker-images)
  - [Table of contents](#table-of-contents)
  - [1. What is a Docker image?](#1-what-is-a-docker-image)
  - [2. Images vs containers — the most important distinction](#2-images-vs-containers--the-most-important-distinction)
  - [3. Why images are usually small](#3-why-images-are-usually-small)
  - [4. Where images live — registries](#4-where-images-live--registries)
    - [The default registry — Docker Hub](#the-default-registry--docker-hub)
    - [Using other registries](#using-other-registries)
    - [Logging in to a private registry](#logging-in-to-a-private-registry)
  - [5. Image naming — the full address](#5-image-naming--the-full-address)
  - [6. Official vs unofficial repositories](#6-official-vs-unofficial-repositories)
  - [7. The `docker image …` command namespace](#7-the-docker-image--command-namespace)
  - [8. `docker image pull` — and what really happens](#8-docker-image-pull--and-what-really-happens)
    - [What actually happens when you pull](#what-actually-happens-when-you-pull)
  - [9. `docker image ls` and the `-a` switch](#9-docker-image-ls-and-the--a-switch)
    - [The `-a` / `--all` switch](#the--a----all-switch)
  - [10. Image digests — `sha256:` explained](#10-image-digests--sha256-explained)
    - [What happens if a tag "moves"?](#what-happens-if-a-tag-moves)
    - [Hash hierarchy (going deeper)](#hash-hierarchy-going-deeper)
  - [11. Images and layers — the deep dive](#11-images-and-layers--the-deep-dive)
    - [How layers stack during a build](#how-layers-stack-during-a-build)
  - [12. Storage drivers — merging layers into one filesystem](#12-storage-drivers--merging-layers-into-one-filesystem)
  - [13. Sharing layers across images](#13-sharing-layers-across-images)
  - [14. Multi-architecture images](#14-multi-architecture-images)
  - [15. Searching Docker Hub from the CLI](#15-searching-docker-hub-from-the-cli)
  - [16. Other useful `docker image …` sub-commands](#16-other-useful-docker-image--sub-commands)
  - [17. Deleting images](#17-deleting-images)
  - [18. Cheat sheet](#18-cheat-sheet)
  - [19. Key takeaways](#19-key-takeaways)

---

## 1. What is a Docker image?

A **Docker image** is a **read-only template** that bundles **everything an application needs to run**:

- Application code
- Runtime dependencies and libraries
- A minimal slice of an operating system (filesystem + binaries — **no kernel**)
- Default configuration and metadata (env vars, entrypoint, exposed ports, …)

The classic analogy: an image is like a **stopped VM template**. You don't run the template directly — you start **containers** from it. You typically obtain an image by **pulling** it from a registry (Docker Hub by default), and every image is composed of **stacked, read-only layers**.

```mermaid
flowchart LR
    A[Source code + Dockerfile] -->|docker build| B[(Docker Image<br/>read-only template)]
    B -->|docker pull / push| C[(Registry<br/>e.g. Docker Hub)]
    B -->|docker run| D[Container 1]
    B -->|docker run| E[Container 2]
    B -->|docker run| F[Container N]
    style B fill:#1f6feb,stroke:#0b3d91,color:#fff
    style C fill:#8957e5,stroke:#4b2a87,color:#fff
```

---

## 2. Images vs containers — the most important distinction

This is the single concept everything else builds on:

| Aspect          | **Image**                      | **Container**                          |
| --------------- | ------------------------------ | -------------------------------------- |
| Lifecycle phase | **Build-time** construct       | **Runtime** construct                  |
| Mutability      | Read-only                      | Read/write layer on top                |
| Purpose         | Ship & store the app           | Execute the app                        |
| Created by      | `docker build` / `docker pull` | `docker run` / `docker service create` |
| Analogy         | Class / Template VM            | Object / Running VM                    |

```mermaid
flowchart TB
    subgraph BUILD["BUILD-TIME"]
        DF[Dockerfile] --> IMG[(Image<br/>read-only layers)]
    end
    subgraph RUN["RUNTIME"]
        C1[Container A<br/>+ writable layer]
        C2[Container B<br/>+ writable layer]
        C3[Container C<br/>+ writable layer]
    end
    IMG -->|docker run| C1
    IMG -->|docker run| C2
    IMG -->|docker run| C3
    style IMG fill:#1f6feb,stroke:#0b3d91,color:#fff
    style C1 fill:#2ea043,stroke:#1a6b2b,color:#fff
    style C2 fill:#2ea043,stroke:#1a6b2b,color:#fff
    style C3 fill:#2ea043,stroke:#1a6b2b,color:#fff
```

Starting a container from an image:

```bash
docker container run -d --name web nginx:latest
# or, for a swarm service
docker service create --name web --replicas 3 nginx:latest
```

---

## 3. Why images are usually small

- Images contain **just enough OS** — userland binaries and libraries.
- They **do not include the kernel** (containers share the host kernel).
- Many base images are tiny:

| Base image           | Approx. size |
| -------------------- | ------------ |
| `scratch`            | 0 B (empty)  |
| `alpine:latest`      | ~5–7 MB      |
| `busybox:latest`     | ~1–4 MB      |
| `debian:stable-slim` | ~30 MB       |
| `ubuntu:latest`      | ~28–80 MB    |

Useful references:

- [Alpine on Docker Hub](https://hub.docker.com/_/alpine)
- [Alpine Linux project](https://alpinelinux.org/downloads/)

---

## 4. Where images live — registries

A **registry** is just a server that stores and serves Docker images. Think of it as **"GitHub, but for container images"**:

- You **push** an image to a registry.
- Anyone (or any machine) can **pull** it from there.

### The default registry — Docker Hub

When you type:

```bash
docker pull alpine
```

Docker silently fills in the rest as:

```
docker.io/library/alpine:latest
    ▲          ▲       ▲     ▲
 registry  namespace  name  tag
```

So if you **don't specify** a registry, Docker assumes **Docker Hub** (`docker.io`) — the public default. `library/` is the namespace for **official** images (alpine, nginx, postgres, etc.).

```mermaid
flowchart TD
    REG[("Image Registry<br/>e.g. Docker Hub")]
    REG --> R1["Repository: nginx"]
    REG --> R2["Repository: redis"]
    REG --> R3["Repository: myuser/app"]
    R1 --> T1["nginx:latest"]
    R1 --> T2["nginx:1.25-alpine"]
    R1 --> T3["nginx:stable"]
    R2 --> T4["redis:7.2"]
    R2 --> T5["redis:alpine"]
    R3 --> T6["myuser/app:v1.0"]
    R3 --> T7["myuser/app:v1.1"]
    style REG fill:#8957e5,stroke:#4b2a87,color:#fff
```

### Using other registries

To pull from a different registry, just put the **registry host as a prefix**:

```bash
# GitHub Container Registry (GHCR)
docker pull ghcr.io/<owner>/<repo>:<tag>

# GitLab Container Registry
docker pull registry.gitlab.com/<group>/<project>:<tag>

# Azure Container Registry
docker pull myregistry.azurecr.io/<image>:<tag>

# Amazon ECR
docker pull 123456789.dkr.ecr.us-east-1.amazonaws.com/<image>:<tag>

# Self-hosted (Harbor, Nexus, …)
docker pull registry.mycompany.com/<team>/<app>:<tag>
```

### Logging in to a private registry

Most non-public registries require authentication first:

```bash
docker login ghcr.io                  # GitHub — uses a Personal Access Token
docker login registry.gitlab.com      # GitLab — username + deploy token
docker login                          # defaults to Docker Hub
```

Credentials are saved in `~/.docker/config.json`, after which `pull` and `push` to that registry just work.

---

## 5. Image naming — the full address

The full address of an image is:

```text
[registry-host[:port]/][namespace/]repository[:tag][@digest]
```

Examples:

```bash
# Official repo on Docker Hub
docker image pull alpine:latest
docker image pull mongo:4.2.6
docker image pull alpine                # tag defaults to "latest"

# Unofficial repo on Docker Hub
docker image pull nigelpoulton/tu-demo:v2

# 3rd-party registry (Google Container Registry here)
docker image pull gcr.io/google-containers/git-sync:v3.1.5

# Pinned by immutable digest
docker image pull alpine@sha256:51b67269f3543...
```

> ⚠️ The `latest` tag is **not magic** — it's just a conventional tag name. Whatever the publisher chose to label "latest" is what you get. **Pin a real version (or a digest) for reproducibility.**

---

## 6. Official vs unofficial repositories

- **Official repositories** are vetted and curated by Docker, Inc. They live in the **top-level namespace** of Docker Hub.
- **Unofficial repositories** sit under a user/org namespace. They may or may not follow best practices.

| Type       | URL pattern                      | Examples                                                                                                                                 |
| ---------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Official   | `hub.docker.com/_/<name>`        | [`_/nginx`](https://hub.docker.com/_/nginx/), [`_/redis`](https://hub.docker.com/_/redis/), [`_/mongo`](https://hub.docker.com/_/mongo/) |
| Unofficial | `hub.docker.com/r/<user>/<name>` | `nigelpoulton/tu-demo`, `nigelpoulton/pluralsight-docker-ci`                                                                             |

---

## 7. The `docker image …` command namespace

Everything that has to do with **images** lives under the **`docker image`** namespace:

```bash
docker image pull        docker image ls         docker image inspect
docker image push        docker image rm         docker image history
docker image tag         docker image prune      docker image build
```

> Older shortcuts exist (`docker pull`, `docker images`, `docker rmi`) — they still work, but the `docker image …` form makes it obvious **what kind of object** you're acting on (image vs container vs volume vs network).

---

## 8. `docker image pull` — and what really happens

```bash
docker image pull alpine:latest
docker image pull ghcr.io/owner/repo:1.2.3
```

**Purpose:** Download an image from a registry into your **local image store**, so you can create containers from it.

### What actually happens when you pull

A pull is **not** "download one big zip file." Behind the scenes:

1. **Fetch the manifest** — a small JSON document describing the image and listing every **layer** by its SHA256 digest.
2. **Download each layer you don't already have** — layers travel **gzip-compressed** over the network.
3. **Decompress** each layer as it arrives.
4. **Extract** its filesystem changes into the local image store, on top of the layers below it.
5. **Register the final image** in the local store, indexed by its **content digest**.

```mermaid
sequenceDiagram
    autonumber
    participant U as You
    participant D as Docker daemon
    participant R as Registry
    U->>D: docker image pull alpine:latest
    D->>R: GET /v2/library/alpine/manifests/latest
    R-->>D: manifest JSON (list of layer digests)
    loop For each layer not in local store
        D->>R: GET /v2/library/alpine/blobs/sha256:...
        R-->>D: gzip-compressed layer
        D->>D: decompress + extract into local store
    end
    D->>D: register final image by digest
    D-->>U: ✔ Status: Downloaded newer image for alpine:latest
```

A typical pull's terminal output:

```text
latest: Pulling from library/alpine
4abcf2066143: Pull complete         ← one layer
...
Digest: sha256:51b67269f3543...     ← the image's SHA256 digest
Status: Downloaded newer image for alpine:latest
```

> ⚡ Already-present layers are **skipped**, which is why pulling a second, similar image is often nearly instant.

---

## 9. `docker image ls` and the `-a` switch

```bash
docker image ls         # the images you'd normally care about
docker image ls -a      # include intermediate build layers too
```

**Purpose:** List the images currently stored on this host — `REPOSITORY`, `TAG`, `IMAGE ID`, age, and size.

### The `-a` / `--all` switch

Both `image ls` and `container ls` **hide some things by default**. The `-a` (or `--all`) flag tells them to show **everything**.

- `docker image ls -a` shows **all images, including intermediate ones**. When Docker builds an image, every layer also exists as its own intermediate image. By default those are hidden; with `-a` you see them too. Handy when debugging builds or chasing down disk usage.
- `docker container ls -a` shows **stopped containers** as well as running ones (we'll explore this in the Containers section).

---

## 10. Image digests — `sha256:` explained

Every image (and every layer) is identified by a **SHA256 content hash** — a **64-character hexadecimal** string. Change one byte inside the image and the digest changes completely.

That gives two strong guarantees:

- **Integrity** — what you pulled is byte-for-byte what was pushed.
- **Immutability** — `sha256:51b6…` always means *the exact same image*. Tags like `:latest` can move; **digests cannot**.

Pin a deployment to a digest so it can never change under you:

```bash
docker pull alpine@sha256:51b67269f3543...
```

### What happens if a tag "moves"?

What if you pulled `myapp:v1` yesterday, and the vendor re-uploaded a different image under the **same tag** today? Tags are mutable — digests are not.

```bash
docker image pull alpine
docker image ls --digests alpine
# Take the printed digest and pin it for reproducible deployments.
```

### Hash hierarchy (going deeper)

| Hash                              | What gets hashed                                            | Purpose                                               |
| --------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------- |
| **Image ID**                      | The image's **config file** (which lists layers + metadata) | Uniquely identifies the image                         |
| **Content hash** (per layer)      | The **uncompressed** layer contents                         | Identifies the layer locally                          |
| **Distribution hash** (per layer) | The **compressed** layer blob                               | Identifies the layer on the wire (registry transport) |

Why two layer hashes? When pushing/pulling, Docker compresses each layer to save bandwidth. Compression changes the bytes → the content hash no longer matches. The **distribution hash** lets the registry verify the compressed blob, while the **content hash** verifies the layer once decompressed.

---

## 11. Images and layers — the deep dive

A Docker image is a **stack of loosely-coupled, read-only layers**. Each layer is one or more files added by an instruction in a Dockerfile.

```mermaid
flowchart TB
    subgraph IMAGE["Docker Image (read-only stack)"]
        direction TB
        L4["Layer 4 — App source code (COPY . /app)"]
        L3["Layer 3 — Python deps (RUN pip install)"]
        L2["Layer 2 — Python runtime (RUN apt-get install python)"]
        L1["Layer 1 — Base OS (FROM ubuntu:20.04)"]
        L4 --> L3 --> L2 --> L1
    end
    style L1 fill:#0d1117,stroke:#30363d,color:#c9d1d9
    style L2 fill:#161b22,stroke:#30363d,color:#c9d1d9
    style L3 fill:#21262d,stroke:#30363d,color:#c9d1d9
    style L4 fill:#30363d,stroke:#484f58,color:#c9d1d9
```

Two ways to inspect an image's layers:

```bash
docker history ubuntu:latest        # each layer + the command that created it
docker image inspect ubuntu:latest  # full JSON: layers + metadata
```

### How layers stack during a build

- Every image starts with a **base layer** (e.g. `FROM ubuntu:20.04`).
- Each subsequent Dockerfile instruction (`RUN`, `COPY`, `ADD`, …) **adds a new layer on top**.
- All layers below are **read-only**; the writable layer only exists at container runtime.

```mermaid
flowchart LR
    subgraph BUILD["Build progression"]
        direction LR
        S1["FROM ubuntu:20.04<br/>→ Layer 1 (base OS)"] -->
        S2["RUN apt install python3<br/>→ Layer 2 added"] -->
        S3["COPY app.py /app/<br/>→ Layer 3 added"] -->
        S4["CMD python3 /app/app.py<br/>→ metadata only, no new layer"]
    end
```

---

## 12. Storage drivers — merging layers into one filesystem

Docker uses a **storage driver** to stack and present all layers as a single, unified root filesystem inside the container.

| Platform | Common drivers                                               |
| -------- | ------------------------------------------------------------ |
| Linux    | `overlay2` (default), `aufs`, `devicemapper`, `btrfs`, `zfs` |
| Windows  | `windowsfilter` (NTFS)                                       |

```mermaid
flowchart TB
    subgraph PHYS["Physical layers on disk"]
        P1[Layer 1]
        P2[Layer 2]
        P3[Layer 3]
    end
    SD["Storage Driver<br/>(overlay2)"]
    UNIFIED["Single unified rootfs<br/>presented to the container"]
    P1 --> SD
    P2 --> SD
    P3 --> SD
    SD --> UNIFIED
    style SD fill:#1f6feb,stroke:#0b3d91,color:#fff
    style UNIFIED fill:#2ea043,stroke:#1a6b2b,color:#fff
```

---

## 13. Sharing layers across images

Multiple images can **share identical layers**. Docker only stores each unique layer **once** on disk, which saves space and accelerates pulls.

```mermaid
flowchart TB
    subgraph SHARED["Shared base layers (stored once)"]
        BASE1[Layer A — ubuntu base]
        BASE2[Layer B — python runtime]
    end
    IMG1["Image: app:v1<br/>+ Layer C1 (app code v1)"]
    IMG2["Image: app:v2<br/>+ Layer C2 (app code v2)"]
    IMG3["Image: app:v3<br/>+ Layer C3 (app code v3)"]
    BASE1 --> BASE2
    BASE2 --> IMG1
    BASE2 --> IMG2
    BASE2 --> IMG3
    style BASE1 fill:#0d1117,stroke:#30363d,color:#c9d1d9
    style BASE2 fill:#161b22,stroke:#30363d,color:#c9d1d9
```

Try it yourself:

```bash
docker image pull -a nigelpoulton/tu-demo
docker image ls
# Notice the total disk used is far less than the sum of each image's size.
```

---

## 14. Multi-architecture images

A single image tag (e.g. `golang:1.22`) can transparently serve binaries for many platforms — Linux & Windows, on x86_64, ARMv7, ARM64, IBM Z, IBM POWER, s390x, etc.

This is implemented in the Registry API with two constructs:

- **Manifest** — describes the layers for **one** (OS, architecture) pair.
- **Manifest list** (a.k.a. *image index*) — a top-level index that points to multiple manifests, one per platform.

```mermaid
sequenceDiagram
    autonumber
    participant Client as Docker Client<br/>(linux/arm64)
    participant Hub as Docker Hub<br/>Registry API
    participant ML as Manifest List
    participant M as Manifest<br/>(linux/arm64)
    participant L as Layers (blobs)

    Client->>Hub: docker pull golang:1.22
    Hub->>Client: announce OS/arch detection
    Client-->>Hub: client = linux/arm64
    Hub->>ML: lookup manifest list for golang:1.22
    ML-->>Hub: list of per-platform manifests
    Hub->>M: pick manifest matching linux/arm64
    M-->>Hub: layer descriptors
    Hub->>L: fetch each layer blob
    L-->>Client: stream layers
```

> **All official images have manifest lists.**

Useful commands:

```bash
# Inspect the manifest list of a public image
docker manifest inspect golang

# Build a multi-arch image with Buildx
docker buildx build --platform linux/arm/v7,linux/arm64,linux/amd64 \
    -t myuser/myimage:multi --push .

# Hand-roll a manifest list from pre-built per-arch images
docker manifest create   myuser/myimage:multi   myuser/myimage:amd64 myuser/myimage:arm64
docker manifest push     myuser/myimage:multi
```

---

## 15. Searching Docker Hub from the CLI

```bash
docker search nigelpoulton
docker search asami76

# Restrict to official images only
docker search alpine --filter "is-official=true"
docker search ubuntu --filter "is-official=true"
```

---

## 16. Other useful `docker image …` sub-commands

```bash
docker image inspect <name>     # full JSON metadata (layers, env, cmd, entrypoint, …)
docker image history <name>     # how this image was built, layer by layer
docker image rm <name>          # delete a local image
docker image prune              # delete dangling (untagged) images
docker image prune -a           # delete ALL unused images
docker image tag src tgt        # add another name/tag to an existing image
docker image push reg/repo:tag  # upload to a registry
```

A worked tagging + push example:

```bash
# Take an existing image and give it a new name pointed at a private registry
docker image tag myapp:v1 registry.mycompany.com/team-x/myapp:v1

# Authenticate, then push
docker login registry.mycompany.com
docker image push registry.mycompany.com/team-x/myapp:v1
```

---

## 17. Deleting images

```bash
# Remove one or more images by name or ID
docker image rm <image>[:<tag>] [<image2> ...]

# List just the IDs of every local image
docker image ls -q

# Nuke every image on the host (force)
docker image rm $(docker image ls -q) -f

# Smarter cleanup
docker image prune       # remove dangling images only
docker image prune -a    # remove every image not used by any container
```

> 💡 Containers that reference an image hold it in place. Stop & remove the containers first, or pass `-f` to force-remove the image (which leaves dangling references behind).

---

## 18. Cheat sheet

| Command                           | What it does                                            |
| --------------------------------- | ------------------------------------------------------- |
| `docker image pull <image>`       | Download an image from a registry                       |
| `docker image ls`                 | List images stored locally                              |
| `docker image ls -a`              | …including intermediate build layers                    |
| `docker image ls --digests`       | Also show each image's digest                           |
| `docker image inspect <image>`    | Full metadata (layers, config, env, …)                  |
| `docker image history <image>`    | Per-layer build history                                 |
| `docker image tag src tgt`        | Add another name/tag to an existing image               |
| `docker image push reg/repo:tag`  | Upload to a registry                                    |
| `docker image rm <image>`         | Delete a local image                                    |
| `docker image prune [-a]`         | Cleanup dangling (or all unused) images                 |
| `docker manifest inspect <image>` | Inspect the manifest (or manifest list) on the registry |
| `docker buildx build …`           | Build images (incl. multi-arch) via BuildKit            |
| `docker login [registry]`         | Authenticate to a registry                              |
| `docker search <term>`            | Search Docker Hub from the CLI                          |

---

## 19. Key takeaways

1. An **image** is a **read-only, layered template**; a **container** is a **running instance** with a writable layer on top.
2. Images come from **registries** (Docker Hub by default) and are addressed as `registry/namespace/repo:tag` — or, for reproducibility, by **digest**.
3. Use the **`docker image …`** namespace so each command makes the object type explicit.
4. **Pulls are layer-by-layer**, gzip-compressed on the wire, and cached locally — repeated pulls are nearly free.
5. **`-a` / `--all`** is the universal "show me everything" switch (`image ls -a`, `container ls -a`).
6. **Layers are shared and deduplicated** on disk → efficient storage and fast subsequent pulls.
7. **Manifest lists** make a single tag work across multiple OS/architecture combos.
8. **Tags are mutable, digests are not** — pin digests in production.
