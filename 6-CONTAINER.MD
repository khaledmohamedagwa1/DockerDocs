# 7. Docker Containers — A Teaching Guide

> A complete, slide-friendly walk-through of Docker containers. Every diagram is rendered inline with Mermaid, so this file works anywhere markdown renders (GitHub, VS Code, Jupyter, MkDocs) — no external image files required.

---

## Table of contents

- [7. Docker Containers — A Teaching Guide](#7-docker-containers--a-teaching-guide)
  - [Table of contents](#table-of-contents)
  - [1. What is a container?](#1-what-is-a-container)
  - [2. Containers vs Virtual Machines](#2-containers-vs-virtual-machines)
    - [VM architecture](#vm-architecture)
    - [Container architecture](#container-architecture)
  - [3. The "VM tax" — why containers win](#3-the-vm-tax--why-containers-win)
  - [4. The Open Container Initiative (OCI)](#4-the-open-container-initiative-oci)
  - [5. Getting Docker running](#5-getting-docker-running)
    - [Check Docker is alive](#check-docker-is-alive)
    - [Run Docker without `sudo` (Linux)](#run-docker-without-sudo-linux)
    - [Is the daemon up?](#is-the-daemon-up)
  - [6. The `docker container …` command namespace](#6-the-docker-container--command-namespace)
  - [7. Under the hood — what `docker run` actually does](#7-under-the-hood--what-docker-run-actually-does)
    - [What the flags mean](#what-the-flags-mean)
  - [8. `run` is several commands in one](#8-run-is-several-commands-in-one)
    - [Mental model](#mental-model)
    - [The three pieces on their own](#the-three-pieces-on-their-own)
  - [9. The container lifecycle](#9-the-container-lifecycle)
    - [Status values you'll see in `docker container ls -a`](#status-values-youll-see-in-docker-container-ls--a)
    - [Lifecycle commands](#lifecycle-commands)
  - [10. `docker container ls` and the `-a` switch](#10-docker-container-ls-and-the--a-switch)
    - [The `-a` / `--all` switch](#the--a----all-switch)
  - [11. Naming containers](#11-naming-containers)
  - [12. Specifying a command to run inside](#12-specifying-a-command-to-run-inside)
    - [How to know which shells / tools exist inside](#how-to-know-which-shells--tools-exist-inside)
  - [13. PID 1 — why the first process is special](#13-pid-1--why-the-first-process-is-special)
    - [Quick refresher — what is PID 1?](#quick-refresher--what-is-pid-1)
    - [The special responsibilities of PID 1](#the-special-responsibilities-of-pid-1)
    - [Scenario 1 — `docker stop` takes 10 seconds and kills your app hard](#scenario-1--docker-stop-takes-10-seconds-and-kills-your-app-hard)
    - [Scenario 2 — zombie processes pile up](#scenario-2--zombie-processes-pile-up)
    - [Scenario 3 — container stops "for no reason" when the shell closes](#scenario-3--container-stops-for-no-reason-when-the-shell-closes)
    - [Why PID 1 is critical — summary](#why-pid-1-is-critical--summary)
    - [Rules of thumb](#rules-of-thumb)
  - [14. Stopping gracefully — SIGTERM vs SIGKILL](#14-stopping-gracefully--sigterm-vs-sigkill)
  - [15. Detached mode and port mapping — the nginx walkthrough](#15-detached-mode-and-port-mapping--the-nginx-walkthrough)
    - [What is Nginx?](#what-is-nginx)
    - [The `-p` (port mapping) flag](#the--p-port-mapping-flag)
    - [The `-d` (detached) flag](#the--d-detached-flag)
    - [What happens **without** `-d`?](#what-happens-without--d)
    - [Quick rule](#quick-rule)
    - [Verify it](#verify-it)
  - [16. Writing data inside a container (and why you shouldn't)](#16-writing-data-inside-a-container-and-why-you-shouldnt)
  - [17. Restart policies — keeping containers alive automatically](#17-restart-policies--keeping-containers-alive-automatically)
    - [How to set it](#how-to-set-it)
    - [The four strategies](#the-four-strategies)
      - [`no` (default)](#no-default)
      - [`on-failure[:N]`](#on-failuren)
      - [`always`](#always)
      - [`unless-stopped`](#unless-stopped)
    - [Quick decision guide](#quick-decision-guide)
    - [Quick demo — `always`](#quick-demo--always)
    - [How Docker decides when to retry](#how-docker-decides-when-to-retry)
    - [Verify the policy](#verify-the-policy)
    - [One last note](#one-last-note)
  - [18. Inspecting containers — `Cmd` vs `Entrypoint`](#18-inspecting-containers--cmd-vs-entrypoint)
  - [19. Docker is like Git — the mental model](#19-docker-is-like-git--the-mental-model)
    - [The Git ↔ Docker analogy](#the-git--docker-analogy)
  - [20. `docker container commit` — save changes as a new image](#20-docker-container-commit--save-changes-as-a-new-image)
    - [Step 1 — start a fresh container](#step-1--start-a-fresh-container)
    - [Step 2 — make some changes inside](#step-2--make-some-changes-inside)
    - [Step 3 — see what changed (`docker container diff`)](#step-3--see-what-changed-docker-container-diff)
    - [Step 4 — commit the changes](#step-4--commit-the-changes)
    - [Step 5 — verify](#step-5--verify)
    - [Step 6 — use the new image](#step-6--use-the-new-image)
    - [Step 7 — (optional) push it to a registry](#step-7--optional-push-it-to-a-registry)
  - [21. When *not* to use `docker container commit`](#21-when-not-to-use-docker-container-commit)
  - [22. Worked example — SQL Server in a container](#22-worked-example--sql-server-in-a-container)
  - [23. Tidying up](#23-tidying-up)
  - [24. Cheat sheet](#24-cheat-sheet)
  - [25. Key takeaways](#25-key-takeaways)

---

## 1. What is a container?

A **container is the runtime instance of an image**. If an image is the "stopped VM template," a container is the **template booted into a process**.

- A single image can spawn **many containers**, each independent of the others.
- Containers **share the host's OS/kernel** instead of bundling their own — that's why they start in milliseconds and weigh megabytes, not gigabytes.
- A container's lifecycle is **tied to its main process (PID 1)**: when that process exits, the container exits with it.

```mermaid
flowchart LR
    IMG[(nginx:latest<br/>image — read-only)]
    C1[Container A<br/>PID 1 = nginx]
    C2[Container B<br/>PID 1 = nginx]
    C3[Container C<br/>PID 1 = nginx]
    IMG -->|docker run| C1
    IMG -->|docker run| C2
    IMG -->|docker run| C3
    style IMG fill:#1f6feb,stroke:#0b3d91,color:#fff
    style C1 fill:#2ea043,stroke:#1a6b2b,color:#fff
    style C2 fill:#2ea043,stroke:#1a6b2b,color:#fff
    style C3 fill:#2ea043,stroke:#1a6b2b,color:#fff
```

The three commands you'll use 80% of the time:

```bash
docker container run <image> [command]    # create + start a new container
docker container stop <name|id>           # stop a running container
docker container rm  <name|id>            # delete it for good
```

Quick examples:

```bash
docker container run -it ubuntu /bin/bash
docker container run -it alpine:latest sleep 10
```

---

## 2. Containers vs Virtual Machines

This is the comparison that *finally* makes containers click.

|                     | **Virtual Machine**    | **Container**                      |
| ------------------- | ---------------------- | ---------------------------------- |
| Virtualizes         | **Hardware**           | **The OS**                         |
| Boot time           | Minutes                | Milliseconds                       |
| Size                | Gigabytes              | Megabytes                          |
| Per-instance OS     | Full guest OS + kernel | Shares host kernel — just userland |
| Isolation tech      | Hypervisor (Type 1/2)  | Linux namespaces + cgroups         |
| Density on one host | Tens                   | Hundreds–thousands                 |

### VM architecture

```mermaid
flowchart TB
    HW[Physical Hardware]
    HOST[Host OS]
    HYP[Hypervisor]
    subgraph VMS["Virtual Machines"]
        direction LR
        V1["VM 1<br/>Guest OS + Kernel<br/>+ libs + App"]
        V2["VM 2<br/>Guest OS + Kernel<br/>+ libs + App"]
        V3["VM 3<br/>Guest OS + Kernel<br/>+ libs + App"]
    end
    HW --> HOST --> HYP --> V1
    HYP --> V2
    HYP --> V3
    style HYP fill:#8957e5,stroke:#4b2a87,color:#fff
```

### Container architecture

```mermaid
flowchart TB
    HW2[Physical Hardware]
    HOST2[Host OS + shared Kernel]
    ENG[Docker Engine]
    subgraph CTS["Containers"]
        direction LR
        K1["Container 1<br/>libs + App"]
        K2["Container 2<br/>libs + App"]
        K3["Container 3<br/>libs + App"]
        K4["Container 4<br/>libs + App"]
    end
    HW2 --> HOST2 --> ENG --> K1
    ENG --> K2
    ENG --> K3
    ENG --> K4
    style ENG fill:#1f6feb,stroke:#0b3d91,color:#fff
    style HOST2 fill:#2ea043,stroke:#1a6b2b,color:#fff
```

In one line:

> **Hypervisors perform _hardware_ virtualization. Containers perform _OS_ virtualization.**

---

## 3. The "VM tax" — why containers win

Every VM pays a tax that containers don't:

- **Resources** — each VM ships its own kernel, init system, services, swap. Containers share the host's.
- **Licenses** — each guest OS may need its own license. Containers don't.
- **Boot time** — VMs boot a full OS. Containers just start a process.
- **Attack surface** — one kernel per host means **one** surface to patch, not N.

```mermaid
flowchart LR
    subgraph V["10 VMs"]
        VK1[Kernel] --- VK2[Kernel] --- VK3[Kernel]
        VK3 --- VK4[+ 7 more]
    end
    subgraph C["10 Containers"]
        SK[Shared host kernel]
    end
    style V fill:#3d1f1f,stroke:#7d3030,color:#fff
    style C fill:#0d3d1f,stroke:#1a6b2b,color:#fff
```

---

## 4. The Open Container Initiative (OCI)

Containers aren't a Docker-only thing. The **[Open Container Initiative (OCI)](https://www.opencontainers.org)** is the industry body that standardizes:

- **Image format** — the on-disk layout of an image.
- **Runtime spec** — how to start, stop, and supervise a container.
- **Distribution spec** — how registries push and pull images.

That's why an image built by Docker can run on Podman, containerd, CRI-O, Kubernetes, and so on — they all speak the same OCI specs.

```mermaid
flowchart LR
    OCI((OCI Specs))
    OCI --> Docker
    OCI --> Podman
    OCI --> containerd
    OCI --> CRIO[CRI-O]
    OCI --> K8s[Kubernetes nodes]
    style OCI fill:#8957e5,stroke:#4b2a87,color:#fff
```

---

## 5. Getting Docker running

Where to install Docker depends on your OS:

- **Mac / Windows** → [Docker Desktop](https://www.docker.com/products/docker-desktop)
- **Linux** → the `docker.io` (or `docker-ce`) package from your distro

### Check Docker is alive

```bash
docker version
```

You should see both a **Client** and a **Server** section. If the Server section is missing or the command errors out, the daemon isn't running.

A typical output:

```text
Client:
 Version:           20.10.7
 API version:       1.41
 OS/Arch:           linux/amd64
Server:
 Engine:
  Version:          20.10.7
  API version:      1.41 (minimum version 1.12)
 containerd:
  Version:          1.5.5
 runc:
  Version:          1.0.1
 docker-init:
  Version:          0.19.0          ← this is "tini", we'll meet it again in §13
```

### Run Docker without `sudo` (Linux)

By default the Docker socket is owned by `root`. Add yourself to the `docker` group so you don't need `sudo` every time:

```bash
sudo getent group                     # list local groups
groups                                # which groups am I currently in?
sudo usermod -a -G docker <username>  # add user to the docker group
# log out + back in for it to take effect
groups
```

> ⚠️ Members of the `docker` group effectively have root on the host. Treat membership accordingly.

### Is the daemon up?

```bash
service docker status
systemctl is-active docker
```

---

## 6. The `docker container …` command namespace

Everything that has to do with **containers** lives under the **`docker container`** namespace:

```bash
docker container run        docker container create     docker container start
docker container stop       docker container kill       docker container restart
docker container ls         docker container rm         docker container exec
docker container logs       docker container inspect    docker container stats
docker container commit     docker container diff       docker container pause
```

> Same idea as `docker image`: there are older shortcuts (`docker ps`, `docker stop`, `docker rm`) that still work, but the namespaced form is clearer because it tells you **which kind of object** you're acting on (container vs image vs volume vs network).

---

## 7. Under the hood — what `docker run` actually does

```bash
docker container run -it ubuntu:latest
```

What actually happens when you press Enter:

1. The Docker **client** POSTs the request to the Docker API on the local socket `/var/run/docker.sock`.
2. The Docker **daemon** checks the **local image store** for `ubuntu:latest`. If it's not there, it pulls it from Docker Hub.
3. The daemon asks **`containerd`** to manage the container's lifecycle.
4. `containerd` asks **`runc`** to create the container — namespaces, cgroups, rootfs, the works.
5. Once the child process is alive, `runc` exits; `containerd` keeps supervising.

```mermaid
sequenceDiagram
    autonumber
    participant U as You (CLI)
    participant D as dockerd
    participant CT as containerd
    participant R as runc
    participant K as Linux kernel
    U->>D: docker container run -it ubuntu:latest
    D->>D: image present locally? if not, pull
    D->>CT: create container request
    CT->>R: fork runc (OCI runtime spec)
    R->>K: setup namespaces + cgroups + rootfs
    K-->>R: container process started (PID 1)
    R-->>CT: ok, parent exits
    CT-->>D: container is up
    D-->>U: attached TTY → root@<id>:/#
```

### What the flags mean

```bash
docker container run -it ubuntu:latest /bin/bash
```

| Flag / arg             | Meaning                                                     |
| ---------------------- | ----------------------------------------------------------- |
| `-i`                   | **Interactive** — keep STDIN open even if not attached      |
| `-t`                   | Allocate a **pseudo-TTY**                                   |
| `ubuntu:latest`        | The image to run                                            |
| `/bin/bash`            | The command to run **as PID 1** inside the container        |
| `root@50949b614477:/#` | The container's shell prompt — the hostname is its short ID |

> 🧠 Run `ps -elf` inside the container — you'll see that `bash` is **PID 1**. Everything else you spawn is its child.

---

## 8. `run` is several commands in one

`docker container run` is a **convenience command**. Behind the scenes it does **several discrete operations** in sequence — each of which you could also do by hand:

```text
docker container run image
        │
        ▼
┌───────────────────────────────────────────────────────────┐
│ 1. Look for the image locally                              │
│      → if missing, docker image pull <image>               │
│ 2. docker container create <image>                         │
│      → produces a CREATED container with a fresh ID        │
│ 3. docker container start <container-id>                   │
│      → PID 1 starts → state becomes RUNNING                │
│ 4. (optional) attach STDIN/STDOUT/STDERR to your terminal  │
│      → only when you use -it (interactive) or -a (attach)  │
└───────────────────────────────────────────────────────────┘
```

So `docker container run -it alpine` is roughly equivalent to:

```bash
docker image pull alpine                  # only if needed
docker container create -it alpine        # → returns a container ID
docker container start <id>
docker container attach <id>              # to actually see/use the shell
```

You'd almost never type those four lines by hand, but knowing they're all in there explains a lot:

- Why **the first run of a new image is slow** (the `pull` step) but later runs are fast.
- Why **`docker container ls -a` shows new containers** even from quick `run` commands — every `run` creates one.
- Why you can split the steps when you need fine control: e.g. `create` first to attach networks/volumes, then `start` later.
- Why **flags like `-p`, `-v`, `--name`, `--network` only work on `run` or `create`** (they shape the container *at creation time*), while flags like `--restart` can also be changed later with `docker container update`.

### Mental model

> **`run` = `pull` (if needed) + `create` + `start` + (optional) `attach`**

Think of it the same way you'd think of `git clone` — it's not a primitive command, it's a *bundle* of `init` + `remote add` + `fetch` + `checkout` that the tool exposes as one line because that's how you'll use it 95% of the time.

### The three pieces on their own

```bash
docker container create --name web nginx        # prepare, don't start
docker container start  web                     # bring it to life
docker container run    -d --name web nginx     # do both in one shot
```

- **`create`** — image is unpacked, namespaces are laid out, networks/volumes can be attached, but **PID 1 has not started**. State = `created`.
- **`start`** — actually starts PID 1. State = `running`.
- **`run`** — the everyday shortcut: pull + create + start, all in one.

---

## 9. The container lifecycle

A container moves through a small set of states:

```mermaid
stateDiagram-v2
    [*] --> Created: docker container create
    Created --> Running: docker container start
    [*] --> Running: docker container run
    Running --> Paused: docker container pause
    Paused --> Running: docker container unpause
    Running --> Exited: process exits / stop
    Exited --> Running: docker container start
    Exited --> [*]: docker container rm
    Running --> [*]: docker container rm -f
```

### Status values you'll see in `docker container ls -a`

| Status         | Meaning                                                                                                                                         |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **created**    | Container is **prepared** (image extracted, namespaces set up) but PID 1 **hasn't been started yet**.                                           |
| **running**    | PID 1 is alive — the container is doing work.                                                                                                   |
| **paused**     | All processes inside are **frozen** (`SIGSTOP`). They're alive but not executing.                                                               |
| **restarting** | Docker is in the middle of restarting it (common with `--restart=on-failure`).                                                                  |
| **exited (N)** | PID 1 has terminated with exit code `N`. The container is stopped but its filesystem and metadata are still on disk — and can be started again. |
| **dead**       | Cleanup failed (rare — usually after a daemon crash). Needs `rm`.                                                                               |

### Lifecycle commands

```bash
docker container run     <image>     # create + start
docker container stop    <name|id>   # graceful stop (SIGTERM → wait → SIGKILL)
docker container kill    <name|id>   # immediate SIGKILL
docker container start   <name|id>   # restart an Exited container
docker container restart <name|id>   # stop + start
docker container pause   <name|id>   # SIGSTOP every process inside
docker container unpause <name|id>   # resume
docker container rm      <name|id>   # delete (only when stopped)
docker container rm -f   <name|id>   # force-delete a running one
docker container prune               # bulk delete all stopped containers
```

---

## 10. `docker container ls` and the `-a` switch

```bash
docker container ls
```

**Purpose:** List the **currently running containers** on this host — name, image, command, status, ports, container ID. Use it to see "what's alive right now" — anything stopped is hidden by default.

> Older equivalent: `docker ps`. Both still work.

### The `-a` / `--all` switch

Both `image ls` and `container ls` **hide some things by default**. The `-a` (or `--all`) flag tells them to show **everything**.

```bash
docker container ls -a
```

**Shows all containers — running *and* stopped.**

This is the important one in daily use:

| Without `-a`                | With `-a`                                              |
| --------------------------- | ------------------------------------------------------ |
| Only **running** containers | **All** containers — running, stopped, exited, created |

After you `exit` from an interactive container, it disappears from `docker container ls` but stays visible in `docker container ls -a` with a status like `Exited (0)`. That's how you find — and clean up — leftover stopped containers.

> Older equivalent: `docker ps -a`. The `-a` flag also works on `docker image ls` to show intermediate build layers.

Useful companions:

```bash
docker container ls -q       # IDs only — perfect for piping into rm/stop
docker container ls -aq      # IDs of every container, running or not
docker container ls -s       # add "SIZE" column (writable layer footprint)
docker container ls --filter status=exited
```

---

## 11. Naming containers

By default Docker invents a friendly random name (`gallant_einstein`, `priceless_jepsen`, …). You almost always want to choose your own with `--name`:

```bash
docker container run --name sawsan -it ubuntu:latest /bin/bash
```

Why bother:

- Easier to stop / restart / exec into later.
- Predictable hostnames inside user-defined networks (containers can resolve each other by name).
- Cleaner logs and `docker ps` output.

> Names must be **unique on the host** — you can't have two containers called `sawsan` at the same time, even if one is stopped.

---

## 12. Specifying a command to run inside

Every image has a **default command** set in its Dockerfile (via `CMD` / `ENTRYPOINT`). Anything you put **after the image name** on `run` **overrides** that default:

```bash
docker container run alpine ls /              # run "ls /" instead of the default
docker container run alpine echo hello
docker container run -it alpine sh            # start an interactive shell
docker container run -it ubuntu bash          # start Bash in Ubuntu
```

So the pattern is:

```text
docker container run [flags] <image> [command-to-run-inside]
```

### How to know which shells / tools exist inside

Different base images ship with different toolboxes:

| Image                   | Available shell(s)                                      |
| ----------------------- | ------------------------------------------------------- |
| **`alpine`**            | `sh` (BusyBox) — **no `bash`** by default               |
| **`debian` / `ubuntu`** | both `sh` and `bash`                                    |
| **`distroless`**        | essentially no shell at all (intentional, for security) |

To **explore what's inside** an image:

```bash
# list the shells the system knows about
docker container run --rm alpine cat /etc/shells

# list everything in /bin and /usr/bin
docker container run --rm alpine ls /bin /usr/bin

# check whether a specific tool exists
docker container run --rm alpine which bash      # empty → not installed
docker container run --rm ubuntu  which bash     # /bin/bash

# open whatever shell is there
docker container run -it alpine sh               # Alpine → use sh
docker container run -it ubuntu bash             # Ubuntu/Debian → bash works
```

> Rule of thumb: try `bash` first, fall back to `sh` if it's not there. `sh` is **almost always** present.

The `--rm` flag in those examples auto-removes the container the moment it exits — perfect for throwaway one-liners.

---

## 13. PID 1 — why the first process is special

We've already said it more than once: *"a container lives exactly as long as its PID 1."* That's only part of the story. **PID 1** isn't just "the first process" — on Linux it has **special responsibilities and special rules**, and ignoring them is one of the most common sources of weird container behavior.

### Quick refresher — what is PID 1?

On every Linux system, the **very first process to start after the kernel boots** is given the process ID **`1`**. Everything else descends from it.

On a normal Linux server, PID 1 is something like **`systemd`** or **`init`** — a heavyweight program written specifically for the job, because PID 1 has duties that no normal program has.

Inside a container, **PID 1 is whatever command you ran**. If you did `docker container run nginx`, then **`nginx` is PID 1**. If you did `docker container run -it alpine sh`, then **`sh` is PID 1**.

> That's the catch: most apps were **never written to be PID 1**, and that causes problems.

### The special responsibilities of PID 1

On Linux, the kernel gives PID 1 two unique jobs that **every other process** is exempt from:

**1. Reaping orphaned children (zombie reaping).** When any process's child dies, it doesn't truly disappear — it becomes a **zombie** until its parent calls `wait()` on it. If a parent dies first, all its orphaned children get **re-parented to PID 1**, and PID 1 is then responsible for reaping their zombies. A real init like `systemd` does this automatically. Your web app does not.

**2. Signal handling.** The kernel **does not give PID 1 default signal handlers**. That means signals like `SIGTERM` and `SIGINT`, which would normally kill *any other process*, are **silently ignored by PID 1** unless the program explicitly registers a handler for them.

```mermaid
flowchart LR
    subgraph CTR["Container"]
        P1["PID 1<br/>(main process)"]
        P2["child"]
        P3["child"]
        P1 --> P2
        P1 --> P3
    end
    P1 -. "exits / killed" .-> X((Container stops))
    style P1 fill:#1f6feb,stroke:#0b3d91,color:#fff
    style X fill:#3d1f1f,stroke:#7d3030,color:#fff
```

### Scenario 1 — `docker stop` takes 10 seconds and kills your app hard

You run a service via a shell wrapper (a very common mistake in Dockerfiles):

```bash
docker container run -d --name web nginx sh -c "nginx -g 'daemon off;'"
```

Now stop it:

```bash
time docker container stop web
# ... waits ~10 seconds ...
# real    0m10.5s
```

**What just happened:**

1. `docker stop` sent **SIGTERM** to PID 1.
2. PID 1 here is **`sh`** (not `nginx`!). `sh` has no signal handler for `SIGTERM` while it's blocked waiting on a child → the signal is **ignored**.
3. Nginx never receives the signal — `sh` is sitting between them.
4. After **10 seconds** (the default grace period), Docker gives up and sends **SIGKILL**, which **cannot be ignored**. Everything is killed instantly.
5. Nginx didn't get to **flush its logs, close connections, or shut down gracefully**.

**The fix — skip the shell:**

```bash
docker container run -d --name web nginx                # default CMD is the nginx binary
# OR explicitly:
docker container run -d --name web nginx nginx -g "daemon off;"
```

Now `nginx` itself is PID 1, it **does** have a `SIGTERM` handler, and `docker stop` returns in milliseconds with a clean shutdown.

> **Rule:** in Dockerfiles, use the **exec form** (`CMD ["nginx", "-g", "daemon off;"]`) — not the shell form (`CMD nginx -g 'daemon off;'`). The exec form runs your binary as PID 1 directly. The shell form wraps it in `/bin/sh -c "…"`, which becomes PID 1 instead.

### Scenario 2 — zombie processes pile up

Imagine an app that spawns short-lived helper processes (image converters, sidecar scripts, language workers — anything that `fork()`s). If that app is PID 1 and **doesn't reap its grandchildren**, you'll see this build up:

```bash
docker container exec web ps -ef
# UID    PID  PPID  STIME  TTY  CMD
# root     1     0  10:01  ?    /myapp
# root    27     1  10:01  ?    [worker] <defunct>     ← zombie
# root    34     1  10:02  ?    [worker] <defunct>     ← zombie
# root    41     1  10:03  ?    [worker] <defunct>     ← zombie
```

`<defunct>` = zombie. Each one is using a slot in the kernel's process table. Eventually you hit the limit and the host **can't fork** new processes — at which point everything mysteriously stops working.

**The fix — use `--init`:**

Docker bundles a tiny purpose-built init called **`tini`** (it's the `docker-init` binary you may have noticed in `docker info` and `docker version`). Add **`--init`** to your run command:

```bash
docker container run -d --init --name web myapp
```

Now the process tree looks like:

```text
PID 1 → tini  (proper init: reaps zombies, forwards signals)
PID 7 → /myapp
PID … → workers (parented to tini if orphaned → reaped cleanly)
```

`tini` does the two PID 1 jobs correctly **and** forwards signals to your app — so `SIGTERM` reaches your code, and zombies disappear automatically.

### Scenario 3 — container stops "for no reason" when the shell closes

You start an interactive Alpine container:

```bash
docker container run -it alpine sh
```

You type some commands, then:

```bash
/ # exit
```

The container is **gone** from `docker ps`. *"But I didn't tell it to stop!"*

**Why:** `sh` was PID 1. `exit` ends the shell. PID 1 has terminated → the container's only reason to exist is gone → the kernel tears it down → Docker marks it `Exited (0)`.

> This isn't a bug, it's the rule: **no PID 1 = no container.** It's the same reason `docker stop` kills the container — both end PID 1.

If you want to step out without stopping it:

- **Detach** with `Ctrl-P Ctrl-Q` instead of `exit`.
- Or start the container **detached** (`-d`) with a long-running command, and use `docker exec -it … sh` to enter and exit freely.

### Why PID 1 is critical — summary

| If PID 1 doesn't…               | What happens                                                                      |
| ------------------------------- | --------------------------------------------------------------------------------- |
| **Handle `SIGTERM`**            | `docker stop` is a 10-second wait + `SIGKILL` — no graceful shutdown              |
| **Reap zombies**                | The process table fills with `<defunct>` entries — eventually the host can't fork |
| **Stay running**                | Container exits immediately, no matter what other processes are inside            |
| **Forward signals to children** | `Ctrl-C`, `SIGTERM`, etc. never reach your real app                               |

### Rules of thumb

1. **Run your real binary directly** as PID 1 (use exec-form `CMD` in Dockerfiles).
2. If your app **spawns child processes**, use **`--init`** so something proper handles signals + zombies.
3. If you absolutely *must* use a shell wrapper, make it `exec` the real binary: `sh -c 'exec myapp "$@"'` — this replaces the shell with your app so your app **becomes PID 1**.
4. Make sure your app **handles `SIGTERM`** with a clean shutdown path (close DB connections, drain in-flight requests, flush logs).

> PID 1 is the difference between a container that shuts down in **50 milliseconds, gracefully**, and one that takes **10 seconds and corrupts state** every time you redeploy.

---

## 14. Stopping gracefully — SIGTERM vs SIGKILL

```bash
docker container stop <name|id>
```

Under the hood, `docker stop` is a two-step polite-then-firm shutdown:

1. Send **`SIGTERM`** to PID 1, asking it to clean up.
2. Wait **10 seconds** (configurable with `--time`/`-t`).
3. If the process is still alive, send **`SIGKILL`**.

```mermaid
sequenceDiagram
    autonumber
    participant U as You
    participant D as Docker daemon
    participant P as PID 1 in container
    U->>D: docker container stop web
    D->>P: SIGTERM
    Note over P: app should flush, close conns, exit
    alt exits in 10s
        P-->>D: process exits cleanly ✔
    else still running
        D->>P: SIGKILL (after 10s)
        P-->>D: process force-killed
    end
```

**Why this matters:** your application code should **trap SIGTERM** and shut down gracefully (drain connections, flush writes, close DB pools). If it doesn't, you'll get hard kills in production — *and you now know that running through a shell wrapper makes this even worse (§13).* 

To kill a container outright in one shot:

```bash
docker container kill <name|id>      # immediate SIGKILL — no grace period
docker container rm -f <name|id>     # stop + remove in one step
```

---

## 15. Detached mode and port mapping — the nginx walkthrough

Running with `-it` attaches your terminal to the container. For long-running services, you want **detached** mode — the container runs in the background.

```bash
docker container run -d -p 8080:80 nginx
```

**Purpose:** start an **Nginx web server** inside a container, expose it on port **8080** of your host, and leave it running in the background. Opening <http://localhost:8080> in a browser shows the Nginx welcome page — served entirely from inside the container.

### What is Nginx?

**Nginx** (pronounced *"engine-x"*) is one of the most widely used pieces of server software in the world. It's three things in one:

- **Web server** — serves static files (HTML, CSS, JS, images) very fast.
- **Reverse proxy** — sits in front of application servers and forwards requests to them.
- **Load balancer** — spreads traffic across multiple backend servers.

It's lightweight, battle-tested, and shows up in front of huge portions of the public internet. The official image (`nginx`) is one of the most-pulled images on Docker Hub — perfect for trying out port mapping because it gives you a **visible result in the browser**.

By default, the official Nginx image **listens on port 80 inside the container.**

### The `-p` (port mapping) flag

`-p host:container` connects a port on **your host machine** to a port **inside the container**:

```text
-p 8080:80
   ^^^^  ^^
   host  container
```

- **`80`** = the port Nginx listens on **inside** the container.
- **`8080`** = the port on **your machine** that forwards to it.

Without this flag, the container's port is **isolated by its network namespace** and unreachable from outside. With it, Docker sets up a tiny network bridge so anything hitting `host:8080` is forwarded to `container:80`.

You can change either side: `-p 80:80` (host port 80 → container 80), `-p 9000:80` (host 9000 → container 80), etc.

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant H as Host:8080
    participant C as Container:80 (nginx)
    B->>H: HTTP GET /
    H->>C: forwarded via -p 8080:80
    C-->>H: 200 OK + index.html
    H-->>B: page rendered
```

### The `-d` (detached) flag

`-d` (`--detach`) tells Docker:

> *"Start the container in the background and give me my shell back. Just print the container ID and exit."*

Use it for **long-running services** (web servers, databases, message brokers) — anything you want to run continuously without tying up a terminal.

### What happens **without** `-d`?

```bash
docker container run -p 8080:80 nginx        # no -d
```

The container runs in the **foreground**, **attached** to your terminal:

- Your shell is **frozen on this command** until the container stops — you can't type anything else in this terminal.
- Nginx's **logs stream live** into your terminal (access logs and error logs).
- The site still works at <http://localhost:8080> — port mapping doesn't depend on `-d`.
- Pressing **`Ctrl-C`** sends a stop signal to PID 1 inside the container → Nginx exits → the container stops.

It's the same container, the same Nginx — just attached to your terminal instead of running in the background.

### Quick rule

| Flag                | Use when                                                                             |
| ------------------- | ------------------------------------------------------------------------------------ |
| **`-d`**            | You want a service to keep running and free your terminal (typical web/API/DB case). |
| **No `-d`**         | You want to watch the logs live or quickly try something and `Ctrl-C` out of it.     |
| **`-it`** (no `-d`) | You want an **interactive shell** inside the container (Alpine demo earlier).        |

### Verify it

```bash
docker container ls                 # see the nginx container with 0.0.0.0:8080->80/tcp
curl http://localhost:8080          # or open in a browser → Nginx welcome page
docker container logs <name>        # peek at the access/error logs
docker container stop <name>        # stop it when you're done
```

To open a shell inside an already-running container:

```bash
docker container exec -it <name> bash
# (or sh, for alpine-based images)
```

> `docker exec` starts a **new** process inside the container. It does **not** restart the main process — so when you `exit`, the container keeps running.

Detach without killing: **`Ctrl-P Ctrl-Q`** while you're attached to a container's TTY.

---

## 16. Writing data inside a container (and why you shouldn't)

You *can* write data inside a running container:

```bash
# Inside the container shell
cd /tmp
echo "Jan 25th, the day Egypt stood still" > newfile
ls -l
cat newfile
```

Stop the container, start it again, and reattach — the file is still there:

```bash
docker container stop  sawsan
docker container start sawsan
docker container exec -it sawsan bash
cat /tmp/newfile
```

But here's the catch:

> ⚠️ **Two important notes:**
> 1. The data lives on the **Docker host's local filesystem**. If the host fails, the data is gone.
> 2. Containers are designed to be **immutable**. Writing application data into the container's writable layer is an anti-pattern.

The right answers (covered in later sections):

- **Volumes** — Docker-managed storage that outlives the container.
- **Bind mounts** — mount a host directory into the container.
- **`tmpfs` mounts** — RAM-backed, ephemeral by design.

---

## 17. Restart policies — keeping containers alive automatically

By default, when a container's main process exits, the container just **stays exited** — your responsibility to start it again. For real services (web servers, APIs, databases) that's the opposite of what you want: you want Docker to **bring them back automatically** after a crash, a host reboot, or a daemon restart.

**Restart policies** are how you tell Docker *"if this container ever stops, here's what to do."*

### How to set it

```bash
docker container run -d --restart=<policy> --name web nginx
```

Change the policy on an existing container without recreating it:

```bash
docker container update --restart=<policy> web
```

### The four strategies

Docker supports exactly four restart policies:

| Policy               | Triggers a restart when…                                                               | Survives `docker stop`?                                                   | Survives **daemon / host** restart?                                       |
| -------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| **`no`** *(default)* | Never                                                                                  | —                                                                         | —                                                                         |
| **`on-failure[:N]`** | The container **exits with a non-zero code** (i.e. crashed). Optional max retries `N`. | Yes (stop wins)                                                           | Only restarts containers that were running and previously exited non-zero |
| **`always`**         | The container exits **for any reason** — even exit code 0 or a manual stop             | **No** — even if you `stop` it, the daemon will start it again on restart | **Yes**                                                                   |
| **`unless-stopped`** | Same as `always`, **except** if you manually `stop` it, it stays stopped               | **Yes** — manual stop is respected                                        | **Yes** (unless you had stopped it)                                       |

#### `no` (default)

```bash
docker container run --restart=no alpine echo hi
```

Container runs once. Exits. Done. Docker does **nothing** to bring it back. Use for one-shot tasks, batch jobs, or local experiments.

#### `on-failure[:N]`

```bash
docker container run -d --restart=on-failure:5 my-worker
```

Only restarts if the process **exits with a non-zero status** (crashed, threw an unhandled exception, etc.). If it exits cleanly with `0`, Docker leaves it alone. The optional `:N` caps the number of consecutive retries (e.g. `:5` means give up after 5 failed restarts). Without `:N`, Docker keeps retrying forever.

Best for: **batch / cron-like jobs** where success means "done" but a crash should retry a few times.

#### `always`

```bash
docker container run -d --restart=always nginx
```

Restart on **any** exit — clean exits, crashes, manual stops, host reboots, all of it. Docker treats `always` containers as essentially **mandatory** — even `docker stop` only stops them temporarily; the next daemon start brings them back.

Best for: **critical services you never want to be down**, where even "I stopped it on purpose" probably means "I'm fixing something quickly and want it back when the daemon restarts."

#### `unless-stopped`

```bash
docker container run -d --restart=unless-stopped nginx
```

Identical to `always`, with **one important difference**: if you **manually** `docker stop` the container, it stays stopped — even across daemon/host restarts. The daemon will only auto-restart it if it crashed or exited on its own.

Best for: **production services** where you *do* want operators to be able to stop a container intentionally and have that stick. **This is the most-used policy in practice.**

### Quick decision guide

| If you want…                                     | Use                                           |
| ------------------------------------------------ | --------------------------------------------- |
| "Run once and stop, like a script"               | `no`                                          |
| "Retry a failed job a few times, then give up"   | `on-failure:N`                                |
| "Stay up no matter what — even ignore my `stop`" | `always`                                      |
| "Stay up, but respect my manual stops"           | `unless-stopped` ← **the production default** |

```mermaid
flowchart LR
    A([Container exits]) --> B{Restart policy}
    B -- no --> EXIT([stay Exited])
    B -- always --> A2([restart])
    B -- unless-stopped & not manually stopped --> A2
    B -- unless-stopped & manually stopped --> EXIT
    B -- on-failure & exit ≠ 0 --> A2
    B -- on-failure & exit = 0 --> EXIT
```

### Quick demo — `always`

```bash
docker container run --name neversaydie -it --restart always alpine sh
# inside the container:
exit
# back on the host:
docker container ls
docker container inspect neversaydie | grep -i RestartCount
```

You'll see the container is right back up, and `RestartCount` keeps climbing.

### How Docker decides when to retry

For `on-failure`, `always`, and `unless-stopped`, Docker uses **exponential backoff** between restart attempts — it waits a bit longer each time (100 ms, then 200 ms, 400 ms, … up to ~1 minute) so a tight crash loop doesn't burn the host. If the container stays up for **at least 10 seconds**, Docker resets the counter.

### Verify the policy

```bash
docker inspect -f '{{.HostConfig.RestartPolicy.Name}}' web
docker inspect -f '{{.HostConfig.RestartPolicy.MaximumRetryCount}}' web
```

### One last note

Restart policies only apply to **standalone containers**. In **Docker Swarm** or **Kubernetes**, the orchestrator handles restarts and rescheduling at a higher level — and the restart policies look slightly different there. But for plain `docker container run`, the four above are everything you need.

---

## 18. Inspecting containers — `Cmd` vs `Entrypoint`

Images embed a **default command** that runs when you start a container without overriding it. Look at it with:

```bash
docker image inspect <image>
docker container inspect <name|id>
```

In the JSON you'll see one (or both) of:

- **`Cmd`** — the default command line. **Easy to override** by passing args after the image name on `docker run`.
- **`Entrypoint`** — a fixed prefix. Anything you append on the command line becomes **arguments to `Entrypoint`**, not a replacement.

Concretely:

```bash
# nginx:latest has Cmd ["nginx", "-g", "daemon off;"]
docker container run nginx                          # runs nginx
docker container run nginx echo hello               # OVERRIDES Cmd → runs echo

# Imagine an image with Entrypoint ["python", "app.py"]
docker container run myapp --debug                  # runs: python app.py --debug
```

Rule of thumb when building your own images:

- Use **`ENTRYPOINT`** for the "what the container *is*" (e.g. `["python", "app.py"]`).
- Use **`CMD`** for the default arguments that users may override (e.g. `["--port", "8080"]`).

---

## 19. Docker is like Git — the mental model

If you've used Git, the next set of commands will feel surprisingly familiar. Docker's images are versioned, layered, and *content-addressed*, just like Git commits.

### The Git ↔ Docker analogy

| Git concept                 | Docker equivalent                                                                       |
| --------------------------- | --------------------------------------------------------------------------------------- |
| **Working directory**       | Container's **writable layer** (the changes you make at runtime)                        |
| **`git diff`**              | **`docker container diff`** — see what changed in the writable layer                    |
| **`git commit`**            | **`docker container commit`** — freeze those changes into a new immutable layer / image |
| **Git commit hash**         | Image's **SHA256 digest** (also content-addressed)                                      |
| **`git log`**               | **`docker image history`** — list of layers that built up to this image                 |
| **Branch / tag**            | Image **tag** (e.g. `myapp:1.0`)                                                        |
| **Remote repo (GitHub)**    | **Registry** (Docker Hub, GHCR, GitLab, …)                                              |
| **`git push` / `git pull`** | **`docker image push` / `docker image pull`**                                           |

Same mental shape — *content-addressed, immutable snapshots, with a remote you push and pull from.*

```mermaid
flowchart LR
    WD["Container writable layer<br/>(your runtime changes)"]
    DIFF["docker container diff"]
    COMMIT["docker container commit<br/>→ new image"]
    PUSH["docker image push<br/>→ registry"]
    WD --> DIFF --> COMMIT --> PUSH
    style WD fill:#21262d,stroke:#30363d,color:#c9d1d9
    style COMMIT fill:#1f6feb,stroke:#0b3d91,color:#fff
    style PUSH fill:#8957e5,stroke:#4b2a87,color:#fff
```

---

## 20. `docker container commit` — save changes as a new image

We'll start from a plain Alpine container, install `curl` inside it, **commit** that change as a new image, and then use the new image.

### Step 1 — start a fresh container

```bash
docker container run -it --name lab alpine
```

You're inside Alpine. Confirm there's no `curl` yet:

```bash
/ # curl --version
sh: curl: not found
```

### Step 2 — make some changes inside

```bash
/ # apk add --no-cache curl
/ # curl --version
curl 8.5.0 ...
```

That `apk add` wrote new files into the container's **writable layer** — exactly like editing files in a Git working directory.

Exit out:

```bash
/ # exit
```

The container is now **stopped** (`Exited 0`), but its writable layer is **still on disk**.

### Step 3 — see what changed (`docker container diff`)

```bash
docker container diff lab
```

Output looks like:

```text
A /usr/bin/curl
A /usr/lib/libcurl.so.4
C /var/cache/apk
...
```

The prefixes (just like `git diff` markers):

| Code  | Meaning          |
| ----- | ---------------- |
| **A** | **A**dded file   |
| **C** | **C**hanged file |
| **D** | **D**eleted file |

This is the **set of changes** that would become a new layer if you committed.

### Step 4 — commit the changes

```bash
docker container commit lab alpine-curl:1.0
```

Two things to notice:

- **`lab`** = the source container.
- **`alpine-curl:1.0`** = the **name:tag** of the new image you're creating.

Behind the scenes, Docker:

1. Freezes the writable layer into a new **read-only layer**.
2. Stacks it on top of the original Alpine image's layers.
3. Hashes the result into a brand-new **SHA256 digest**.
4. Registers that as `alpine-curl:1.0` in your local image store.

It just became a real, reusable image.

You can also attach a message and metadata, very `git commit -m`-like:

```bash
docker container commit \
  -m "add curl" \
  -a "Romyo <r.cortbawi@everteam-gs.com>" \
  lab alpine-curl:1.0
```

### Step 5 — verify

```bash
docker image ls
# alpine-curl   1.0    9a3f...   3 seconds ago    9.2MB

docker image history alpine-curl:1.0
# the new layer shows on top, with your "add curl" comment
```

### Step 6 — use the new image

Run a brand-new container from your customized image:

```bash
docker container run --rm alpine-curl:1.0 curl --version
# curl 8.5.0 ...
```

`curl` is there from the moment the container starts — because it lives **inside the image now**, not just inside one container's writable layer.

### Step 7 — (optional) push it to a registry

```bash
docker image tag  alpine-curl:1.0  ghcr.io/<owner>/alpine-curl:1.0
docker image push                  ghcr.io/<owner>/alpine-curl:1.0
```

Now anyone can `docker pull ghcr.io/<owner>/alpine-curl:1.0` and get exactly that snapshot — same SHA256, same files, same behavior.

---

## 21. When *not* to use `docker container commit`

Even though `commit` works and feels natural after Git, in production you'll almost always **build images from a `Dockerfile`**, not from committed containers. Why:

| Problem with `commit`                                                | Why `Dockerfile` wins                            |
| -------------------------------------------------------------------- | ------------------------------------------------ |
| The image's content depends on **what you happened to type by hand** | The build is a **script** anyone can rerun       |
| No record of *how* the image was made                                | The `Dockerfile` **is** the record               |
| Hard to reproduce                                                    | One file → identical image every time            |
| Easy to accidentally bake in secrets, tmp files, shell history       | Builds are clean, intentional, reviewable in PRs |

> Think of `docker container commit` like `git commit` made by manually copying files into the repo — it works, but it's not the way you'd actually develop software. The proper "source code" for an image is its **Dockerfile**.

`commit` is still genuinely useful for:

- **Quick experiments / snapshots** — "save the current state of my sandbox before I break something."
- **Forensics / debugging** — capture a misbehaving container's exact state to inspect later.
- **One-off conversions** — turn a hand-built dev box into an image, then transcribe what you did into a Dockerfile.

---

## 22. Worked example — SQL Server in a container

From the [Microsoft SQL Server image on Docker Hub](https://hub.docker.com/_/microsoft-mssql-server):

```bash
docker run -e "ACCEPT_EULA=Y" \
           -e "SA_PASSWORD=P@ssw0rd" \
           -e "MSSQL_PID=Express" \
           -p 1433:1433 \
           -d mcr.microsoft.com/mssql/server:2019-latest
```

| Flag                    | What it does                                        |
| ----------------------- | --------------------------------------------------- |
| `-e KEY=VAL`            | Set an environment variable inside the container    |
| `-p 1433:1433`          | Map the SQL Server port to the host                 |
| `-d`                    | Detached                                            |
| `mcr.microsoft.com/...` | Image lives on Microsoft's registry, not Docker Hub |

> 🧠 Whole production-grade services — databases, message brokers, search engines — boot in **seconds** from a single line because the image already contains a vetted, configured installation.

---

## 23. Tidying up

Force-delete every container on the host:

```bash
docker container rm $(docker container ls -aq) -f
```

Force-delete every image on the host:

```bash
docker image rm $(docker image ls -q) -f
```

Smarter cleanup (recommended):

```bash
docker container prune        # remove all stopped containers
docker image prune -a         # remove all unused images
docker system prune -a        # nuke unused containers + images + networks + build cache
```

> 💡 `docker container ls -aq` returns just the IDs of **all** containers (running + stopped) — that's what makes the one-liner above sweep everything.

---

## 24. Cheat sheet

| Command                                             | What it does                                             |
| --------------------------------------------------- | -------------------------------------------------------- |
| `docker container run <image>`                      | Create + start a new container (= pull + create + start) |
| `docker container run -it <image>`                  | Interactive + TTY (attach a shell)                       |
| `docker container run -d <image>`                   | Detached (background)                                    |
| `docker container run --name N <image>`             | Give it a friendly name                                  |
| `docker container run -p H:C <image>`               | Publish host port `H` → container port `C`               |
| `docker container run -e K=V <image>`               | Set environment variable inside container                |
| `docker container run --rm <image>`                 | Auto-remove the container the moment it exits            |
| `docker container run --init <image>`               | Use `tini` as PID 1 (zombies + signals handled)          |
| `docker container run --restart <policy> <image>`   | Apply a restart policy                                   |
| `docker container create <image>`                   | Prepare a container without starting it                  |
| `docker container start <name>`                     | Start a stopped or created container                     |
| `docker container ls`                               | List **running** containers                              |
| `docker container ls -a`                            | List **all** containers (incl. Exited / Created)         |
| `docker container ls -aq`                           | Same, but just IDs (great for pipelines)                 |
| `docker container stop <name>`                      | SIGTERM → wait → SIGKILL                                 |
| `docker container kill <name>`                      | Immediate SIGKILL                                        |
| `docker container restart <name>`                   | stop + start                                             |
| `docker container pause / unpause`                  | Freeze / unfreeze all processes inside                   |
| `docker container exec -it <name> bash`             | Run a new process (shell) inside a running container     |
| `docker container inspect <name>`                   | Full JSON: config + runtime info                         |
| `docker container logs <name>`                      | View stdout/stderr of PID 1                              |
| `docker container stats`                            | Live CPU / mem / I/O for running containers              |
| `docker container update --restart <policy> <name>` | Change restart policy without recreating                 |
| `docker container diff <name>`                      | Show changed files in the writable layer (Git-style)     |
| `docker container commit <name> <repo:tag>`         | Snapshot the container as a new image                    |
| `docker container rm <name>`                        | Delete a stopped container                               |
| `docker container rm -f <name>`                     | Force-delete a running container                         |
| `docker container prune`                            | Bulk delete all stopped containers                       |
| `Ctrl-P Ctrl-Q`                                     | Detach from a TTY without stopping the container         |

---

## 25. Key takeaways

1. A **container** is a **running image** — a single isolated process tree that shares the host kernel.
2. **PID 1 is the container.** Use exec-form `CMD`, add `--init` when your app forks children, and trap `SIGTERM` for graceful shutdown.
3. Containers are **OS virtualization**, VMs are **hardware virtualization** — that's where every advantage (size, speed, density) comes from.
4. Thanks to the **OCI**, the same image runs on Docker, Podman, containerd, and Kubernetes.
5. **`run` is not one command** — it's `pull` (if needed) + `create` + `start` + optional `attach`. Knowing that explains a lot of "why does this flag only work on `run`?" questions.
6. **`-a` is the "show me everything" switch** — `docker container ls -a` is where stopped containers go to be found and cleaned up.
7. Use `-d` for services, `-it` for interactive sessions, `--name` for sanity, `-p` for networking, `-e` for config, `--rm` for throwaways.
8. Containers are **immutable by design** — persist data with **volumes**, not by writing into the container filesystem.
9. **`unless-stopped`** is the everyday production restart policy. `always` ignores manual stops; `on-failure:N` is for batch jobs.
10. **Docker is like Git**: `diff` → `commit` → `push`. But for real images, use a **Dockerfile** — `commit` is for debugging and experiments, not for shipping.
