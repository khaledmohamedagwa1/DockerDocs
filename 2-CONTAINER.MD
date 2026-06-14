
## The Big Insight: Ship the App, Skip the OS

Let's reframe the problem. What we actually want to ship is:

- **the application**
- **its dependencies**

That's it. **Without** dragging a whole operating system along with it — because, as we just saw, the OS is the heaviest, most expensive, and most painful part of the whole picture.

So the question becomes:

> *Can we package only the app + its dependencies and somehow run it without giving it its own full OS?*

![Ship the app and dependencies without dragging a full operating system along](assets/ship-app-skip-os.svg)

To answer that, we need to look at how an OS is actually built.

### An OS Has Two Layers: Kernel Mode and User Mode

A modern operating system is essentially split into two halves:

#### Kernel Mode — the part that talks to hardware

When you boot a machine (or a VM), the first thing the OS does is bring up the **kernel**. The kernel is the privileged, low-level core of the OS, and it's responsible for the *"black, plumbing"* work:

- Discovering and managing **hardware** — CPU, RAM, motherboard, disks, network cards, GPUs
- **Memory management** — who gets what RAM, virtual memory, paging
- **Process scheduling** — who gets to run on the CPU and when
- **Filesystem and I/O** — reading and writing to disks
- **Networking stack** — packets in and out
- **System calls** — the interface every program uses to ask the OS for anything

This is the layer that actually **communicates with the hardware**.

#### User Mode — the part the human (and apps) see

On top of the kernel sits **user mode**: everything that runs *without* hardware privileges. That includes:

- The **GUI / desktop environment**
- The **login screen** where you type your username and password
- The **shell / command-line interface**
- System services and daemons
- And — most importantly for us — **applications**

User-mode programs can't touch the hardware directly. Whenever they need something (read a file, send a packet, allocate memory) they ask the **kernel** via a system call.


### What Do We Actually Need to Run an App?

Here's the key observation:

> An application doesn't really care about *most* of user mode.
> It doesn't need its own GUI. It doesn't need its own login screen. It doesn't even need its own kernel.
> What it needs is **a kernel** to make system calls into — and a kernel is **already running** on the host.

So if we have a host (physical machine or VM) that's already running a Linux kernel — **why install a second one inside a VM just to run an app?**

### The Idea Behind Containers

What if multiple apps could just **share the host's kernel**, while still each having their **own isolated user-mode environment** (their own files, libraries, dependencies, processes, network view)?

That single idea is the heart of what a container is:

> **A container = your app + its user-mode dependencies, running on top of the host's existing kernel — no extra OS, no extra kernel, no extra hypervisor.**


### What This Gets Us

Once containers share the host kernel, the entire **VM Tax** starts to disappear:

| VM World                                   | Container World                                     |
| ------------------------------------------ | --------------------------------------------------- |
| Each VM ships a full guest OS              | Containers ship only the app + its dependencies     |
| Each VM has its own kernel                 | All containers share the host's kernel              |
| OS licenses paid **per VM**                | No per-container OS license — the kernel is one     |
| Support contracts paid **per VM**          | One host OS to support, not N guest OSes            |
| Patch and maintain **per VM**              | Patch the host kernel once — all containers benefit |
| Reserved RAM/CPU just to keep the OS alive | Almost all resources go directly to the app         |
| Image size in **gigabytes**                | Image size in **megabytes**                         |
| Boot time in **seconds–minutes**           | Start time in **milliseconds–seconds**              |

The wins compound:

- **No more N copies of the OS** sitting in RAM and on disk doing the same job.
- **No more N OS licenses** to pay for.
- **No more N OS support contracts.**
- **No more patching N guest OSes** for the same kernel CVE — you patch the host once.
- **No more massive attack surface** per workload — the user-mode footprint per container is tiny.
- **Far higher density** — many more workloads per physical host.

> The container's superpower is exactly this: **one shared kernel, many isolated app environments on top.**

This is the model we were looking for — and it's exactly the one containers implement.

---


## But *How* Do We Actually Build One?

Sharing the kernel is the **idea**. Now we need a practical way to actually **package** an app + only the user-mode bits it needs — and to do it **efficiently**, especially when we have dozens or hundreds of containers.

It turns out the answer has a very close cousin in the **VM world** that's worth understanding first: **base disks** and **differential disks**.

### A Quick Detour: Base Disks and Differential Disks in VMs

In the Hyper-V / Windows VM world, virtual disks come in two flavors that matter here:

#### Base / Template Disk — `.vhd` (or `.vhdx`)

Imagine you want a "standard web server" VM. You do it once, properly:

1. Create a VM.
2. Install the OS.
3. Install IIS / Nginx, the .NET runtime, common tooling, monitoring agents, your standard config.
4. Shut it down and **save that virtual disk as a template**.

That saved `.vhd` file is called the **base disk** (also called the *template disk* or *base image*).

#### The Naive Approach: Just Copy the `.vhd`

When you need 30, 40, 100 of these web servers, the obvious move is: *"just copy the .vhd file 30 times."*

It works — but it's **wasteful**:

- Each copy is a **full duplicate** of the whole disk (maybe 20–40 GB each).
- 40 copies = hundreds of GB of duplicated bytes, even though 99% of the content is **identical**.
- Patching the base means re-copying or re-patching 40 separate disks.

There's a better way.

#### The Better Way: Differential Disks — `.avhd`

Instead of duplicating the base, you create a **differential disk** (in Hyper-V, an `.avhd` / `.avhdx`) **on top of** the base:

- The base `.vhd` stays **read-only** and is shared.
- Each VM gets its own `.avhd` that contains **only its differences** from the base.
- When the VM reads a block, the system first looks in the `.avhd`; if it's not there, it falls back to the base `.vhd`.
- When the VM writes, the changed block lands in the **`.avhd`, not in the base**.

The total disk footprint is now:

> `1 × base .vhd` (shared)  **+**  `N × small .avhd` (per VM, only the diffs)

![Differential disks: one shared base VHD with small AVHD differencing disks and snapshot layers on top](assets/differential-disks.svg)

You also get neat side effects:

- **Snapshots** — take a snapshot, you get *another* differencing layer on top of the current one. Snapshot again, another layer on top. You can stack many.
- **Revert** — to go back, you just drop the top differencing layer; the layers underneath are untouched.
- **Storage efficiency** — instead of duplicating 30 GB × 40 VMs, you store the 30 GB **once** and only pay for what each VM actually changes.

This **base + differential + snapshots** pattern is the key idea to remember — because **containers use almost exactly the same pattern**, just at the application level instead of the disk level.

### The Same Idea, Now in Containers

Bring this back to our container problem:

- We said containers **share the host's kernel**.
- The host kernel is **one and only one** per machine — *one Linux kernel for Linux hosts, one Windows kernel for Windows hosts*.
- An app, however, still needs **some** of the user-mode world to actually run: a few system commands, libraries, runtimes, maybe a service or daemon.
- Different apps need **different** user-mode pieces (a .NET app vs a Node app vs an Nginx server want very different things).

So containers do exactly what VMs did with disks — but with **image layers** instead of `.vhd` / `.avhd`:

1. Start from a **base image** — a minimal slice of user-mode (just the bits a typical app of this family needs): e.g. `ubuntu:22.04`, `alpine`, `debian-slim`, `mcr.microsoft.com/dotnet/aspnet:8.0`.
2. **Add a layer** on top with the **runtime / framework / system packages** the app needs (e.g. install Node.js, or the JDK, or specific shared libraries).
3. **Add another layer** with **your application's dependencies** (e.g. `npm install`, `dotnet restore`, `pip install`).
4. **Add a final layer** with **your application code** itself.

Each step on top is its own **read-only layer**, sitting on the one below it — exactly like an `.avhd` sitting on top of a `.vhd`.



![Container image layers: base image, runtime, dependencies, and app code stacked above the host kernel](assets/container-image-layers.svg)

### Why This Is So Efficient

The layered model is what makes containers feel almost free at scale:

- **Layers are shared between images.** If 30 of your containers all start from the same base image and same runtime layer, those layers are **stored once** on the host and **reused** by all 30.
- **Pulling a new image only downloads the layers you don't already have.** Pushed a new build of your app? Only the top "your code" layer changes — everything else is already cached.
- **Builds are cached layer by layer.** If you didn't change your dependencies, the dependency layer is reused from cache and the build is dramatically faster.
- **Read-only base + thin writable top** mirrors the **base `.vhd` + `.avhd`** model — you keep storage and memory usage tiny per container.

### VM Disks ↔ Container Images — Side by Side

| VM World                        | Container World                                  |
| ------------------------------- | ------------------------------------------------ |
| Base / template disk (`.vhd`)   | Base image (`ubuntu`, `alpine`, `aspnet`, …)     |
| Differential disk (`.avhd`)     | Each additional image layer (runtime, deps, app) |
| One base + many `.avhd` per VM  | One base image + many layers per container image |
| Snapshots stacked on top        | New image tags / versions = new layers on top    |
| Revert by dropping the top diff | Roll back by running an older image tag          |
| Share base disk across many VMs | Share base image layers across many containers   |

### So the Recipe Is

> 1. Take the host's **kernel** (already there, shared).
> 2. Stack only the **user-mode pieces** the app actually needs — as **layers**.
> 3. Put **your app** on the top layer.
> 4. Run it.

That's a container image. That's how we ship "the app + just its dependencies" — without ever shipping an entire OS.

---

## Putting It All Together: So What *Is* a Container, Really?

If we zoom out, the final picture is surprisingly clean.

> A **container** is just:
> **OS specification (the user-mode bits we need) + a set of requirements + the application** —
> all stacked **on top of the host's kernel**.

You start at the kernel (already running on the host) and you keep stacking only the **user-mode pieces** you actually need, one layer at a time, until you reach **your application** on top.

![A container as application, requirements, and needed user-mode OS bits stacked on top of the host kernel](assets/container-stack-definition.svg)

### A Container Is "A VM With the Useless Parts Removed"

That's honestly the easiest mental model:

> A container looks a lot like a VM — **minus** all the parts of the user mode that the app doesn't actually need, **minus** the extra kernel, **minus** the hypervisor.

![A container is like a VM after removing unused user-mode parts, the guest kernel, and the hypervisor](assets/container-vm-trimmed.svg)

Same idea of *"my app's environment, isolated from everything else"* — just trimmed down to the smallest thing that can still run the app.
