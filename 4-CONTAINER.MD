
## `docker version`

```bash
docker version
```

**Purpose:** Quickly check **which version of Docker is installed** and confirm that **both the Client (CLI) and the Server (Engine / daemon) are working and talking to each other**.

Used mainly as a **sanity check after installation** — if this command returns both blocks cleanly, Docker is wired up correctly.

---

## `docker info`

```bash
docker info
```

**Purpose:** Show the **current configuration and state of the Docker Engine and the host** — how many containers/images are on this machine, which storage driver and runtime are in use, what kernel and resources the host provides, and any warnings about the setup.

Used to **verify the Engine is configured the way you expect** and to **spot misconfigurations or warnings** before they cause problems.

---

## `docker container run -it alpine:latest`

```bash
docker container run -it alpine:latest
```

**Purpose:** Pull (if needed) and start a new container from the **Alpine Linux** image, and drop you into an **interactive shell inside it** — so you can poke around the container's filesystem and run commands as if you were SSH'd into a tiny Linux machine.

### What `-it` Means

`-it` is actually **two flags combined**: `-i` + `-t`.

| Flag                       | Meaning                                                                                                                                                   |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`-i` (`--interactive`)** | Keep **STDIN open** so you can *type into* the container (otherwise the container can't read your keystrokes).                                            |
| **`-t` (`--tty`)**         | Allocate a **pseudo-TTY** (terminal) so the shell inside the container behaves like a real terminal — prompts, colors, arrow keys, line editing all work. |

> Rule of thumb: use **`-it` whenever you want to interact with a shell inside the container.** Drop `-it` for background services or one-shot commands.

### What Is Alpine?

**Alpine Linux** is a **minimal Linux distribution** designed specifically to be **tiny, secure, and fast** — and it has become the **default base image** for an enormous number of containers.

It's a Linux user-mode (the kind we described in `Docker.md`), built around:

- **`musl libc`** instead of the bigger `glibc`
- **BusyBox** as a single binary providing most common Unix utilities
- **`apk`** as its package manager (very fast, small)

### Size — Why It's Famous

| Image               | Approx size |
| ------------------- | ----------- |
| `ubuntu:latest`     | ~75 MB      |
| `debian:latest`     | ~120 MB     |
| **`alpine:latest`** | **~7 MB**   |

That's roughly **10–20× smaller** than typical Linux base images. The whole OS user-mode fits in single-digit megabytes.

### Why People Reach for Alpine

- **Tiny images** → faster pulls, faster pushes, less registry storage, faster CI/CD.
- **Faster startup** → less to unpack and mount.
- **Smaller attack surface** → fewer binaries, fewer libraries, fewer CVEs.
- **Great for microservices** → each service ships as a lean image.
- **Huge ecosystem support** → most official images (Node, Python, Nginx, Redis, …) ship an `-alpine` variant.

### When to Be Careful

Alpine's smallness comes from using **`musl` instead of `glibc`**. Most apps are fine, but some — especially Python wheels with native code or certain Node native modules — are built against `glibc` and can fail or run slower on Alpine. In those cases people fall back to `debian-slim` or `distroless`.

---

## `hostname` (inside the container)

Once you're inside the Alpine container (from the previous command), try:

```bash
/ # hostname
3f9a7b2c1d4e
```

**Purpose:** Show the **hostname** of the container — which, by default, is set to the **container's ID** (or more precisely, the **first 12 characters** of its full ID).

### Why the Hostname = Container ID

When Docker creates a container, it assigns it a unique ID (a long hex string). To give the container a sensible *network identity*, Docker takes the **short form of that ID** and sets it as the container's **hostname inside its UTS namespace**.

So out of the box, every container's hostname looks like a random hex string — exactly matching what you'd see in `docker ps` under the **CONTAINER ID** column.

### How to Set a Custom Hostname

Use the **`--hostname`** flag when starting the container:

```bash
docker container run -it --hostname my-alpine alpine:latest
```

Now inside:

```bash
/ # hostname
my-alpine
```

### `--name` vs `--hostname`

These are two different things and people mix them up:

| Flag             | Sets                                  | Visible where                                                                                  |
| ---------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------- |
| **`--name`**     | The container's **Docker name**       | `docker ps` output, `docker logs <name>`, Docker DNS between containers on the same network    |
| **`--hostname`** | The **hostname inside the container** | What `hostname` prints, what's in `/etc/hostname`, what the container reports to apps and logs |

Often you want to set both, and to the same value:

```bash
docker container run -it --name web1 --hostname web1 alpine:latest
```

---

## `exit` (inside the container) — and Why the Container Stops

Inside an interactive container, type:

```bash
/ # exit
```

You're dropped back to your host shell. Now check:

```bash
docker ps           # the container is GONE from the list
docker ps -a        # but it's still there, with STATUS = "Exited (0)"
```

**Purpose / what just happened:** `exit` closes the **shell** you were running inside the container — and because that shell was the container's **main process (PID 1)**, the container **stops the moment the shell exits**.

### The Rule to Remember

> **A container lives exactly as long as its main process (PID 1) is running.**
>
> When PID 1 exits, the container exits — no matter what other processes were inside it.

In the `-it alpine:latest` example, the main process was `/bin/sh`. Typing `exit` ends that shell → PID 1 exits → container stops.

### How to Verify It

```bash
docker ps           # only RUNNING containers — the Alpine one is gone
docker ps -a        # ALL containers — Alpine shows "Exited (0) X seconds ago"
```

The `Exited (0)` means the main process exited cleanly with status code `0`.

### How to Leave Without Stopping the Container

If you want to step out of the shell **but keep the container running**, don't type `exit`. Instead **detach** with the keyboard combo:

```
Ctrl + P, then Ctrl + Q
```

This drops you back to the host shell while leaving the container's main process alive. You can confirm with `docker ps` (it's still there) and re-enter it anytime with:

```bash
docker attach <container>          # re-attach to PID 1 (same shell)
docker exec -it <container> sh     # open a new shell next to the existing one
```

### How to Start in the Background to Begin With

If you never wanted to be attached, use `-d` (detached) instead of `-it`:

```bash
docker container run -d --name web1 alpine:latest sleep infinity
```

The container runs in the background; the only way to stop it is `docker stop web1`.

---
