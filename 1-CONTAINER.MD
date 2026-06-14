## What is a Container?

A **container** is a lightweight, standalone, executable package that bundles an application together with everything it needs to run:

- code
- runtime
- system libraries
- dependencies
- configuration and environment variables

> **But wait — doesn't a Virtual Machine do the same thing?**
>
> At first glance, yes. A VM also packages an application with its dependencies and runs it in isolation. So in the next section we'll make a comparison between the two — **not** to decide which one is "better" or "best", but for two reasons:
>
> 1. Most of us already work with — and understand — how a **VM** works. Using it as a familiar reference point makes it much easier to understand what a **container** actually is and why it behaves the way it does.
> 2. To see how the two are **complementary** rather than competing. In real-world setups, containers often run *inside* VMs, and each solves a different layer of the problem.


---

## Why Do We Need Virtual Machines?

To understand VMs, let's start from the very beginning — **before** they existed.

### The Physical Server Era

In the early days, the model was simple:

- You had a **physical server** with a fixed set of specs (CPU, RAM, disk).
- You installed an **operating system** directly on the hardware.
- On top of that OS, you installed your **application** and all of its **dependencies**.
- That was it — *one server, one OS, one app stack.*

![Physical server era: one physical server with one operating system and one application stack](assets/physical-server-era.svg)

For a while, this worked fine. But as systems grew, this model started to break down.

### The Problems With Physical Servers

**1. Running multiple apps on the same server is painful**

If you wanted to host more than one application on the same machine, you ran into:

- **Dependency conflicts** — App A needs Python 3.8, App B needs Python 3.11. Same OS, same global packages, constant fights.
- **No isolation** — if one app crashed the OS, leaked memory, or hogged the CPU, **every other app on that server went down with it**.
- **Security risks** — a vulnerability in one app could expose every other app sharing the same OS.
- **Conflicting configurations** — different apps wanting different versions of system libraries, web servers, or environment settings.

![Dependency conflicts: two apps on one shared OS require different runtime and library versions](assets/dependency-conflicts.svg)

This is often called **dependency hell**: every app depends on the same shared OS-level packages, but each app may need a different version.

**Dependency hell matrix:**

| App                    | Runtime needed            | Library needed             | What happens on one shared OS                           |
| ---------------------- | ------------------------- | -------------------------- | ------------------------------------------------------- |
| App A                  | Python 3.8                | OpenSSL 1.1                | Works only if the server keeps the older dependency set |
| App B                  | Python 3.11               | OpenSSL 3.x                | Works only if the server upgrades the dependency set    |
| Shared physical server | One global Python install | One global OpenSSL install | Upgrading for one app can break the other app           |

**2. Hardware was getting more and more powerful**

Over time, servers came with way more CPU cores, RAM, and disk than a single application could ever use. So you ended up with two bad options:

- **One app per server** → massive **waste** of expensive hardware (most of the server sitting idle).
- **Many apps per server** → all the conflict and isolation problems above.

**3. Slow and expensive to scale**

Need a new environment for testing? Buy a new server, rack it, install the OS, configure it. That's **weeks**, not minutes.

**4. Hard to move things around**

An app was tightly coupled to the exact server it was installed on. Migrating it to new hardware meant reinstalling and reconfiguring everything from scratch.


### The Idea That Solved It

What if we could take **one powerful physical server** and **slice it up** into multiple smaller, fully isolated "machines" — each one acting like its own independent computer with its own OS, its own apps, and its own resources?

![One physical server sliced into multiple isolated virtual machines](assets/physical-server-to-vms.svg)

That idea is exactly what a **Virtual Machine** is — and that's what we'll look at next.



---

## The Rise of Virtualization

To slice one physical server into many isolated "machines", a new concept had to emerge: **virtualization**.

Virtualization didn't appear all at once — it grew in layers, starting from the hardware and moving up the stack.

### 1. Hardware Virtualization

The first step was to virtualize the **physical resources** of the server so that they could be shared and divided between multiple guests:

- **CPU virtualization** — give each guest the illusion of having its own dedicated CPU(s), while the real CPU is time-shared between them.
- **Memory virtualization** — each guest sees its own contiguous RAM, even though the real RAM is partitioned behind the scenes.
- **Storage virtualization** — virtual disks backed by files or volumes on the real disk.
- **Network virtualization** — virtual NICs, virtual switches, and virtual networks, so each guest behaves as if it has its own network card.

This layer is handled by the **hypervisor** — a piece of software (or firmware) that sits between the hardware and the guests and divides the real resources among them.

### 2. OS Virtualization

Once the hardware was virtualized, the next step was natural: run a **full, independent operating system** on top of each virtualized hardware slice.

Each of these isolated environments — with its own virtual hardware **and** its own OS — is what we call a **Virtual Machine**.

---


### What Do We Need to Make Virtualization Work?

Virtualization doesn't happen on its own. To actually do it in practice, we need **two main building blocks**:

#### 1. The Hypervisor Layer

> A **hypervisor** (also called a *Virtual Machine Monitor / VMM*) is the software (or firmware) layer that sits directly between the **physical hardware** and the **virtual machines**. It is the component responsible for **hardware virtualization** — it takes the real CPU, memory, disk and network and divides them into isolated virtual resources that each VM can use as if it owned them.

The hypervisor is what makes it possible for many VMs — each with its own OS — to share **one** physical server safely and efficiently.

There are two common types:

| Type                    | Where it runs                                        | Examples                                 |
| ----------------------- | ---------------------------------------------------- | ---------------------------------------- |
| **Type 1 — Bare-metal** | Runs directly on the hardware, no host OS underneath | VMware ESXi, Microsoft Hyper-V, Xen, KVM |
| **Type 2 — Hosted**     | Runs as an app on top of a normal host OS            | VMware Workstation, Oracle VirtualBox    |

#### 2. The Management Software

The hypervisor *can* create and run VMs, but on its own it gives you a very low-level interface. In real environments, you also need **software that lets people actually work with VMs** — create them, configure them, operate them, monitor them.

This is the part used by the **DevOps** workflow, and it really splits into two halves:

**Dev side — building the VM**

This is the *creation* side. It answers:

- Which **operating system** should this VM run?
- What **CPU / RAM / disk / network** should it have?
- What **dependencies, packages and configuration** should be installed?
- How do we **define and build** the VM image in a repeatable way?

**Ops side — operating the VM**

This is the *administration* side. It answers:

- **Start / stop / restart** the VM
- **Move** (migrate) it from one host to another
- **Backup** and **restore** it
- **Snapshot** and roll back
- **Monitor** its health, performance, resource usage
- Manage **networking, storage, and access** for it

A platform like **VMware vSphere / vCenter** is a classic example: it sits on top of the hypervisor and gives teams a single place to **build, run, move, back up and monitor** their entire fleet of VMs.

> So: the **hypervisor** makes virtualization technically *possible*, and the **management software** makes it *usable* at scale by real teams.

---


### What Is a Virtual Machine?

> A **Virtual Machine (VM)** is a software-based emulation of a complete computer.
> It runs its own **guest operating system** on top of **virtualized hardware** provided by a **hypervisor**, and behaves exactly like a real physical machine — from the point of view of the OS and the apps running inside it.

A single physical server can now host **many VMs** side-by-side. Each VM has:

- its own OS (Linux, Windows, etc. — they can even be different)
- its own kernel
- its own users, processes, filesystem, and network stack
- its own slice of CPU, RAM, disk, and network

### What This Gave Us

By introducing this layer, virtualization solved most of the pain points of the physical-server era:

- **Better resource utilization** — one powerful server runs many VMs instead of sitting idle.
- **No more "one app, one server"** — multiple apps can live on the same hardware without stepping on each other.
- **Strong isolation** — if one VM crashes, the others keep running. The hypervisor keeps them apart.
- **Faster provisioning** — spinning up a new VM is minutes, not weeks of buying and racking hardware.
- **Portability** — a VM is just a set of files. You can snapshot it, clone it, move it to another host.
- **Cost savings** — fewer physical servers, less power, less cooling, less rack space.

This is the world most of us still work in today: data centers and clouds full of VMs, each running its own OS and its own apps.

But — as we'll see next — VMs solved the **hardware problem**, not the **application problem**. And that's where containers come in.

---


## Where VMs Start to Hurt

VMs were a huge step forward — but as needs grew and the bar for **performance** and **DevOps efficiency** kept rising, the limits of the VM model started to show.

### A VM Is Basically a "Virtual Physical Server"

Let's be honest about what a VM really is: it's a *physical server, just in software*. To stand one up, you still have to:

1. Pick and install an **operating system**.
2. Patch it, harden it, configure users, networking, etc.
3. Install all the **runtime and dependencies** your app needs.
4. Install and configure the **app** itself.
5. Up-front, **reserve hardware resources** for it — RAM, vCPUs, disk, GPU, network bandwidth.

And once that's done, the resources you assigned are **dedicated to that VM**, whether the app is actively using them or sitting idle.

### The Real Goal vs What We Actually Pay For

Step back and ask: **what is the actual goal?**

> The goal is to **run the app**.

Now look at everything that comes before "run the app" in a VM:

- the **guest OS** (often gigabytes on disk, hundreds of MB of RAM just to boot)
- the **kernel**
- system services, daemons, background processes
- OS patches and updates
- the storage and CPU cycles spent just keeping that OS alive

**None of that is your app.** It's all *infrastructure tax* — overhead you pay so the app has somewhere to live. Multiply that by 10, 50, 100 VMs on a host and the waste adds up fast: every VM is dragging around its own full OS, just to run one workload.

### The "VM Tax"

There's actually a name for this overhead — it's commonly called the **VM Tax**: the bundle of costs you pay *per VM* just to keep it alive, **before** you even talk about running your application.

#### 1. Reserved Resources You Can't Reuse

When you create a VM you assign it specs: *e.g. 8 vCPU, 16 GB RAM, 200 GB disk*.

- Those resources are **carved out and locked** for that VM.
- Even when your app is idle at 3 AM, that RAM and CPU **can't be used by anything else**.
- And out of those locked resources, **a big chunk is consumed by the guest OS itself** — kernel, system services, background daemons, logs — before your app gets a single byte.
- In practice, you'll often find that **the OS is using more resources than your actual application**.

#### 2. The Waste Scales With the Number of VMs

It's annoying on one VM. It becomes painful at scale.

> Imagine a cluster of **30 or 40 VMs** on the same physical host(s).

Each one of those VMs is dragging around:

- its own **full operating system**
- its own **kernel and system services**
- its own **reserved CPU / RAM / disk**
- its own **configuration, patches, and updates**

Multiply the per-VM overhead by 30, 40, 100… and a huge percentage of your hardware is being spent **just running operating systems**, not running applications. That's the heart of the VM Tax.

#### 3. Licensing — Paid Per VM

For many enterprise operating systems, **each VM is treated as its own machine** for licensing purposes:

- **Windows Server** (Standard / Datacenter / Enterprise)
- **Red Hat Enterprise Linux (RHEL)**
- **SUSE Linux Enterprise**
- Various commercial middleware on top

So you pay a license **per VM**, not just per physical box. It may be cheaper than a full physical license, but with 30–40 VMs it absolutely adds up — and you're paying that bill *just to run an OS underneath your app*.

#### 4. Support Contracts — Also Per VM

Most enterprise OS vendors sell **support contracts** alongside the license (security patches, certified updates, vendor support tickets, SLAs). Those contracts are typically attached to each OS instance you run — i.e. each VM. More VMs → more support seats to pay for.

#### 5. Operational Maintenance — Per VM

This is the part teams often underestimate. Every VM needs to be **operated like a real server**:

- OS configuration and hardening
- Patching and security updates
- Kernel upgrades and reboots
- User and access management
- Log rotation, monitoring agents, antivirus, backup agents
- Drift detection — "why is VM-17 different from VM-18?"

All of this has to be done **per VM, individually**. Automation tools help (Ansible, Puppet, Chef…), but the *work* is still there, and it grows linearly with the number of VMs.

#### The Punchline

Put it all together — **wasted resources + licenses + support + per-VM maintenance** — and what you get is a model where a frighteningly large share of your time, money and hardware is spent **on the OS layer**, not on the application that's supposed to make you money.

> The dirty secret of the VM model:
> in many clusters, **the OS consumes more resources, attention and budget than the application it was meant to host.**

### Why This Hurts in Practice

- **Performance overhead** — every VM runs a full kernel + OS, eating CPU and RAM that could have gone to actual workloads.
- **Slow startup** — booting a guest OS takes seconds-to-minutes; not great when you want to scale out *now* in response to traffic.
- **Heavy images** — VM images are measured in **gigabytes**, slow to move, slow to copy, slow to deploy.
- **Slow DevOps cycle** — building, shipping, and updating a VM image is much heavier than updating just the app.
- **Poor density** — fewer workloads per physical host than the hardware could actually support.
- **Rigid resource allocation** — RAM/CPU is reserved up-front per VM, even when the app is idle.

So the question becomes:

> *If the goal is just to run the app, do we really need to ship and boot an entire operating system around every single one?*

That question is exactly what **containers** were invented to answer.

---
