
### Why This Works: One Kernel, Many Faces

There's a really important fact hiding here that makes the whole model possible:

**The kernel is essentially one.**

- For **Linux** — there is fundamentally **one Linux kernel**. The same kernel runs everywhere in the world.
- For **Windows** — there is **one Windows kernel**.

What we *call* "different operating systems" on Linux — **Ubuntu, Debian, Fedora, CentOS, Kali, Alpine, Red Hat, SUSE, Arch…** — those distros **share the same kernel**. What makes them feel different is **the user mode**:

| What differs between Linux distros                 | What is the same                |
| -------------------------------------------------- | ------------------------------- |
| Package manager (`apt`, `dnf`, `pacman`, `apk`, …) | The **Linux kernel**            |
| Default shell, system utilities, init system       | System call interface           |
| File layout conventions, default services          | Process / memory / FS model     |
| Pre-installed tools and libraries                  | Hardware drivers and scheduling |

So when a container "looks like Ubuntu" or "looks like Alpine", it's not running a different kernel — it's just **bringing a different user-mode environment** that runs on top of the **host's** kernel.

That's why a Linux container can boot in milliseconds: there's no kernel to load — there's already one running on the host.

### Layers = the Container's "Differential Disks"

The base-disk / differential-disk pattern we saw in VMs (`.vhd` + `.avhd`) shows up in containers too — but here it's called **layers**.

When you build a container image:

- You **start empty**, relying on the host's kernel.
- On top of that, you **add a layer** that gives you an **OS specification** — the minimal user-mode flavor you want (Ubuntu, Alpine, Debian-slim, etc.).
- Then you **keep adding more layers**, one per change you need.

Each layer is itself just **a set of filesystem changes**:

- **Add** a file
- **Modify** an existing file
- **Delete** a file

That's it. A layer is a small, immutable, read-only **diff against the layer below it** — conceptually identical to an `.avhd` against its base `.vhd`.

![Container layers as differential disks: each layer is a read-only filesystem diff with added, modified, or deleted files](assets/container-layers-differential-disks.svg)

### The Final Container = the Sum of All Its Layers

When you actually run the container, the runtime **stacks all of those layers together** and presents them as a single, unified filesystem to the app:

```
┌────────────────────────────────┐
│ Thin writable layer (runtime)  │ ← container's own ".avhd"
├────────────────────────────────┤
│ Layer N — your app code        │
├────────────────────────────────┤
│ Layer N-1 — app dependencies   │
├────────────────────────────────┤
│ Layer N-2 — runtime / libs     │
├────────────────────────────────┤
│ Layer 1 — base OS specification│  (Ubuntu / Alpine / Debian-slim)
├────────────────────────────────┤
│ Host kernel (shared)           │
└────────────────────────────────┘
```

From the app's point of view, it sees one normal filesystem and one normal environment. Under the hood, that view is built by **merging the layers on the fly** (each layer overriding or extending the ones below it).

![Final container layer stack: read-only image layers plus a thin writable runtime layer merged into one filesystem](assets/final-container-layer-stack.svg)

### Image vs Container = VM Template vs VM

There's one more pair of terms that maps almost perfectly back to the VM world:

| VM World                                                    | Container World                                                 |
| ----------------------------------------------------------- | --------------------------------------------------------------- |
| **VM Template** (a read-only "golden" disk)                 | **Image** (the read-only stack of layers)                       |
| **VM** (a live, running instance created from the template) | **Container** (a live, running instance created from the image) |

So:

> An **image is to a container** what a **VM template is to a VM**.
>
> The **image is essentially a read-only container** — its whole job is to sit there, be copied, and be used to spin up actual running containers.

When you "run" an image, the runtime doesn't modify the image itself. It just adds that **thin writable layer on top** of the read-only image and — boom — you have a container. Stop it, remove it, and the image underneath is exactly as it was, ready to spawn the next one.

![Image vs container: a read-only image creates many live containers, like a VM template creates many VMs](assets/image-vs-container-template.svg)

That's why you can:

- Build **one** image and start **hundreds** of containers from it (just like one template → many VMs).
- Throw away misbehaving containers freely — the image is untouched.
- Ship a single image artifact between dev, test, and prod, knowing every container started from it will be **bit-for-bit identical**.

### A Nice Side Effect: We Decoupled the App From the OS

There's one more big payoff hiding in this model that's worth calling out explicitly.

Remember: the **only** thing the host *actually* has to provide is the **kernel**.

- Whether the host is **Fedora, Red Hat, Kali, Debian, Ubuntu, Arch, Alpine…** — at the bottom it's still just a **Linux kernel**.
- Whether the host is **Windows 10 or Windows 11 or Windows Server** — at the bottom it's still just a **Windows kernel**.

That's a *huge* deal. It means the app inside the container is **no longer coupled** to a specific OS distribution on the host. The host can be one Linux flavor, the container can demand a completely different one, and it just works — because the part that has to match (the kernel family) is the only thing being shared.

### "Minimum Requirements" Move Into the Container

In the VM / physical-server world, before you could run an app you had to make sure the **host** met its **minimum requirements**: the right OS version, the right packages installed, the right runtime, the right libraries, the right config. Setting that up on every server was a constant source of pain.

With containers, that whole problem *moves*:

> The minimum requirements are no longer the host's problem — they live **inside the container**, exactly as the app needs them.

If your app needs Fedora user-mode? Add a Fedora base layer to the container.
Needs Node 20? Add a Node 20 layer.
Needs a very specific build of OpenSSL? Add it as a layer.
Needs three obscure native libraries? Add them as a layer.

You bring **everything** the app needs *with you*, **inside the image**. The host only needs to provide a compatible **kernel** — nothing else. That's why containers are so portable: a Linux container with Fedora user-mode runs the same on Ubuntu, RHEL, Debian, or your laptop, because none of those hosts have to "meet the app's requirements" anymore.

---

## So How Does a Container Actually *Use* the Host Kernel?

We keep saying "the container shares the host's kernel." Let's pin down what that actually means, mechanically.

### A Container Is Just a Process (or a Group of Processes)

Here's the surprise that throws most people the first time they hear it:

> A container is **not** a tiny VM.
> A container is just a **regular process** (or a group of regular processes) running on the host — *the kernel has simply given it a private view of the world.*

If you `ps -aux` on the host, you can literally see the container's processes listed alongside everything else. There's no separate operating system running underneath them. There's no hypervisor. There's no second kernel. There's just:

- The host kernel.
- Your app, running as a normal process on that kernel.
- A few kernel features applied to that process to **isolate** it and **limit** it.

That's the whole trick.

### "Depending on the Kernel" = Making System Calls

Every program — in a container or not — ultimately works by asking the kernel for things:

- *"Open this file."*
- *"Allocate this memory."*
- *"Send this packet."*
- *"Create this thread."*
- *"Read from this socket."*

These requests are called **system calls** (syscalls). They are the **only door** between user mode and kernel mode.

A containerized app makes the **exact same syscalls** as a non-containerized app on the same host. The container doesn't translate anything; it doesn't emulate anything; it doesn't run its own kernel. It just calls into the host kernel like any other process — which is why containers have **almost zero runtime overhead** compared to a VM.

This is also why **a Linux container needs a Linux kernel host** and a **Windows container needs a Windows kernel host** — the syscalls only line up with their own kernel family. (More on this in a moment.)

### So… What Keeps Containers Apart, Then?

If the container is "just a process on the host," then the obvious question is:

> *How is it isolated from the host and from every other container?*

The answer: the kernel itself provides a set of features that the container runtime turns on around the container's processes. The big ones:

#### 1. Namespaces — give the container its own *view* of the system

Namespaces are a Linux kernel feature that lets a process see a **private** version of certain global resources. The main ones a container uses:

| Namespace  | What it isolates                                                               |
| ---------- | ------------------------------------------------------------------------------ |
| **PID**    | Process IDs — the container sees only its own processes, with its app as PID 1 |
| **NET**    | Network — its own network interfaces, IPs, routing tables, ports               |
| **MNT**    | Mount points — its own filesystem layout                                       |
| **UTS**    | Hostname and domain name                                                       |
| **IPC**    | Inter-process communication (shared memory, semaphores)                        |
| **USER**   | User and group IDs — a "root" inside can be a non-root outside                 |
| **CGROUP** | Its own view of cgroup membership                                              |
| **TIME**   | Its own clock view (newer kernels)                                             |

So when the container does `ps`, `ifconfig`, `mount`, or `hostname`, it gets answers **specific to itself**, not the host. From inside, it really feels like its own little machine.

#### 2. cgroups — *limit* what the container can use

Namespaces decide **what the container can see**. **Control groups (cgroups)** decide **how much it can use**:

- **CPU** — number of cores, CPU shares, CPU quotas
- **Memory** — hard / soft RAM limits, swap limits
- **Block I/O** — disk read/write bandwidth and IOPS
- **Network I/O** — bandwidth shaping
- **PIDs** — max number of processes
- **Devices** — which device nodes it may touch

This is what stops a runaway container from eating the whole host. It's also what gives containers the *VM-like feeling* of "this thing has 2 vCPU and 1 GB of RAM."

#### 3. Capabilities — *what the container is allowed to ask the kernel to do*

Traditional Unix had only "root or not root." Modern Linux split root's powers into ~40 individual **capabilities** (e.g. `CAP_NET_ADMIN`, `CAP_SYS_ADMIN`, `CAP_SYS_TIME`, `CAP_NET_RAW`…).

When a container starts, the runtime **drops most of them** by default. Even if your app runs as `root` *inside* the container, that "root" can't reboot the host, load kernel modules, change the system clock, or mess with the host's networking — because those capabilities were dropped before your app ever started.

#### 4. seccomp + LSMs — *filter individual syscalls*

There are still hundreds of syscalls a container *could* make. Two more kernel features narrow that down:

- **seccomp** — a syscall filter. The runtime installs a profile saying *"these specific syscalls are allowed, everything else is blocked."* Docker's default profile blocks ~40 risky ones.
- **LSMs (Linux Security Modules)** — **AppArmor** or **SELinux** profiles add mandatory access controls on top: "this process can read these paths, talk to these sockets, and nothing else."

#### 5. Union / Overlay Filesystem — its own *file* view

The image layers we built earlier are stacked at runtime using a **union/overlay filesystem** (e.g. `overlayfs`). The kernel presents the merged view through the **mount namespace** so the container sees a single filesystem — its own — even though under the hood it's just stacked read-only layers + a thin writable top layer on the host.

### What Happens When You "Run" a Container

Put all the pieces together. When you run something like `docker run myapp`, the runtime asks the host kernel to:

1. Create **new namespaces** (PID, NET, MNT, UTS, IPC, USER, …) for this container.
2. Build a unified filesystem from the image's **layers** via overlayfs, and mount it as the new root.
3. Set up **cgroup limits** (CPU, memory, I/O, …).
4. **Drop capabilities** down to a safe minimum.
5. Apply the **seccomp** profile and **AppArmor / SELinux** policy.
6. Set the **hostname**, environment variables, working directory, user.
7. Finally — `exec` your app's process inside all of that.

From that moment on, your app is **just a normal process** on the host kernel, except that:

- It sees only **its own** processes (PID namespace).
- It sees only **its own** filesystem (mount namespace + overlay).
- It sees only **its own** network stack (network namespace).
- It can only use what cgroups allow.
- It can only do what its remaining capabilities + seccomp profile allow.

No new kernel. No new OS. Just **one process, wrapped in kernel-provided isolation**.

### What a Container *Can* and *Can't* Do to the Host

| Container *can*                                    | Container *can't* (by default)                             |
| -------------------------------------------------- | ---------------------------------------------------------- |
| Make any **allowed** syscall to the host kernel    | Run a different kernel than the host                       |
| See and modify files **inside its own mount view** | See or modify host files outside the mounts it was given   |
| See and signal **its own** processes               | See or signal host processes / other containers' processes |
| Use up to its **cgroup-allowed** CPU/RAM/IO        | Exceed those limits or starve the host                     |
| Use its **own** network stack and IPs              | Reconfigure the host's network                             |
| Be "root" inside its **user namespace**            | Be real root on the host (when user namespaces are on)     |

### The Trade-off Behind the Speed

This shared-kernel design is exactly what makes containers so light and fast — and it's also their biggest security trade-off compared to VMs:

- **All containers on a host share one kernel.** A serious bug in *that* kernel could, in theory, let one container break out and affect the others or the host.
- A VM, by contrast, gives each workload its **own** kernel — a bigger isolation boundary, at the cost of all the overhead we discussed earlier.

This is why the "containers vs VMs" picture is really **complementary**, not "one wins":

> In production, you'll often see **containers running inside VMs**. The VM gives you a hard kernel-level isolation boundary; the containers inside it give you packaging, density, and DevOps speed.

That's the model behind almost every modern cloud platform (EKS, AKS, GKE, ECS on Fargate, etc.): a fleet of VMs, with containers scheduled on top.

![Container and VM trade-off: containers share one kernel for speed, VMs provide stronger kernel boundaries, and production combines both](assets/container-vm-tradeoff.svg)

### A Quick Word on Linux vs Windows Containers

Because containers literally call into the host kernel, **the container and the host have to speak the same kernel "language":**

- A **Linux container** needs a **Linux kernel**.
- A **Windows container** needs a **Windows kernel**.

So how does **Docker Desktop on Windows or macOS** run Linux containers, then?

> It quietly runs a **tiny Linux VM** in the background (on Windows, via **WSL2**; on macOS, via a small hypervisor). The Linux containers run inside *that* VM — sharing **its** Linux kernel — while Docker on your host just gives you a friendly CLI to talk to it.

It's a beautiful real-world example of the *containers + VMs are complementary* point: when the kernel families don't match, you slip a VM in between to give the containers the kernel they need.

---



## "Container" Is a Concept — Docker Is One Implementation

A really important point that's easy to miss: just like **"Virtual Machine"** is a concept that's implemented by many different technologies, **"Container"** is *also* just a concept. The way you actually **build, ship, and run** them is a separate engineering choice — and there are several tools that do it, each with different trade-offs.

### The Same Story We Saw With VMs

Think back to the VM world. *"Virtual Machine"* is the idea — *"a software-emulated computer with its own OS, running on a hypervisor."* But the **implementations** are many:

| Concept             | Implementations                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------- |
| **Virtual Machine** | VMware ESXi / Workstation, Microsoft Hyper-V, KVM, Xen, Oracle VirtualBox, Parallels, QEMU… |

You can run a VM on any of those, and the *concept* is the same — but the tooling, file formats, performance, ecosystem, and management story are all different.

### Container Implementations

Containers are exactly the same. The **concept** is *"an isolated user-mode bundle sharing the host kernel."* The **implementations**:

| Concept       | Implementations                                                                                                                   |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **Container** | **Docker**, Podman, containerd, CRI-O, LXC / LXD, runc, Buildah, rkt (deprecated), Windows Server Containers, Hyper-V Containers… |

Each tool plays a different role: some focus on **building** images, some on **running** them, some on **orchestrating** them at scale.

### Docker Is the Most Common (But Not the Only One)

When most people say *"container,"* they actually mean *"Docker container"* — because **Docker** is by far the most popular implementation. It was the tool that made containers mainstream around 2013–2014 by giving developers a clean CLI, an image format (the **OCI image spec** grew out of it), and a public registry (**Docker Hub**).

But it's worth remembering: **Docker is one product** built on top of the underlying kernel features (namespaces, cgroups, overlayfs, etc.). You can swap it out — for example, Kubernetes today usually runs containers through **containerd** or **CRI-O**, not Docker, while still using the same OCI-standard images.

### Two Container Worlds, Defined by the Kernel

Regardless of *which* tool you use, the **kernel divide** we saw earlier still rules everything:

- **Linux containers** — run on a Linux kernel. By far the most common kind. Everything you'll see in tutorials, cloud platforms (EKS/AKS/GKE/Fargate), and Kubernetes is Linux containers unless explicitly stated.
- **Windows containers** — run on a Windows kernel. Used mainly for legacy `.NET Framework`, IIS, or other Windows-only workloads. Come in two flavors: **Windows Server Containers** (true shared-kernel) and **Hyper-V Containers** (each one wrapped in its own micro-VM for stronger isolation).

A container is **always** one of these two kinds — defined by the **kernel it expects**, not by where the *tooling* is installed.

### The Tooling Runs Almost Anywhere

Here's where it gets confusing for newcomers, so let's separate the two cleanly:

| Thing                                              | Where it can live                                                                                              |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| The **container tooling** (Docker / Podman / etc.) | **Linux, Windows, macOS** — install it on whatever workstation or server you like                              |
| The **container itself** (the running workload)    | Only on a **matching kernel** — Linux containers need a Linux kernel, Windows containers need a Windows kernel |

So:

- **Docker on Linux** → Linux containers run natively, sharing the host kernel. (The "pure" case.)
- **Docker Desktop on Windows** → uses **WSL2** behind the scenes to provide a Linux kernel; Linux containers run inside that. (Native Windows containers also possible via Windows kernel.)
- **Docker Desktop on macOS** → spins up a tiny **Linux VM** under the hood; Linux containers run inside it.

The CLI feels identical in all three cases. Under the hood, the kernel story is very different — and it always comes back to: **a container needs the kernel it was built for.**

### The Mental Model

So when you hear *"container,"* keep these three layers separate in your head:

> 1. **The concept** — an app + its user-mode dependencies, sharing the host kernel.
> 2. **The implementation** — Docker, Podman, containerd, LXC, CRI-O, … (Docker is the default mental picture for most people).
> 3. **The kernel family** — Linux or Windows. This is what *truly* dictates where the container can run.

Confuse these and you'll trip over questions like *"why can't my Linux container run directly on Windows?"* or *"is `containerd` a replacement for Docker?"* Keep them separate and the whole ecosystem suddenly makes sense.

---




### Could We Just Merge All the Layers Into One?

Technically, yes — nothing physically stops you from squashing every layer into one big flat image. The runtime would still work just fine.

But in practice:

> **You generally *don't* want to merge them. Keeping them separate is the whole point.**

We'll dig into *why* in the next section — but the short version is: the moment you collapse layers, you lose almost every efficiency benefit we just built up (sharing, caching, fast pulls, fast rebuilds, smaller registries, easy rollbacks). The layers aren't just an internal detail — they're where the magic lives.

