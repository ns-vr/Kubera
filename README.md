# KUBERA — The Execution Paradox

<div align="center">

**A deterministic multi-agent simulation environment for studying payment uncertainty, autonomous decision-making, and systemic liquidity risk.**

[**Launch KUBERA**](https://kubera-six-hazel.vercel.app/) · [**Source Code**](https://github.com/ns-vr/Kubera)

*Understanding the fragility of financial systems.*

</div>

---

## The idea behind KUBERA

### Why I built it

Modern financial systems depend on more than the movement of money. They also depend on messages, acknowledgements, shared information, and the decisions institutions make when the state of a payment is unclear.

I wanted to investigate a specific problem hiding inside that infrastructure: **what happens when a payment has already executed, but the institution that sent it has not received confirmation?**

That uncertainty can change how an institution behaves. It may wait, retry, reserve liquidity, defer another payment, or reroute an obligation. When many institutions respond to similar signals, their individual decisions can interact across the network.

KUBERA grew out of that question. It turns the mechanism into a configurable, observable simulation rather than treating systemic liquidity stress as a single aggregate number.

### The problem

In a payment network, execution and confirmation are not necessarily simultaneous.

A payment can be successfully settled on the rail while its acknowledgement is delayed or ambiguous. The sender may therefore make decisions using an incomplete view of its actual position.

That creates several connected risks:

- **State ambiguity:** the sender cannot immediately distinguish a failed payment from an executed-but-unconfirmed payment.
- **Retry risk:** resubmitting an already executed payment can create a duplicate debit in the model.
- **Liquidity reservation:** institutions may ring-fence funds while waiting for confirmation, reducing freely available liquidity.
- **Queue propagation:** delayed or deferred payments can affect counterparties and contribute to payment backlogs.
- **Correlated responses:** institutions following similar policies or reacting to shared signals may act in synchrony.

Looking at a single payment or institution can miss the interactions that emerge across the wider network.

### The research gap

Payment execution, messaging delays, liquidity management, and autonomous institutional behaviour are often analysed as separate concerns. KUBERA brings these mechanisms into one controlled experimental environment so their interactions can be inspected over time.

The central question is not that correlated decisions *must* amplify systemic risk. It is whether, under particular network structures, liquidity buffers, acknowledgement processes, and agent policies, those interactions measurably change liquidity-shortfall exposure and payment-backlog dynamics.

### The solution

KUBERA models a network of autonomous financial institutions connected by bilateral payment relationships. It explicitly separates payment execution from acknowledgement receipt, gives institutions configurable response policies, and records the resulting liquidity, queue, transaction, and decision states.

Researchers can vary the network, acknowledgement process, retry and reservation policies, and correlation parameters; run seeded simulations and repeated experiments; compare outcomes; inspect the network in 3D; and export the underlying records and reports.

---

## The Execution Paradox: three payment states

This distinction is the core of KUBERA's model.

| State | Meaning | Why it matters |
|---|---|---|
| `NOT_EXECUTED` | The payment has not settled. It may still be queued, waiting for liquidity, or deferred. | No settlement transfer has occurred. |
| `EXECUTED_UNCONFIRMED` | The payment has executed, but the sender has not received final acknowledgement. | The sender's information is incomplete even though funds have moved. |
| `CONFIRMED` | Execution and final acknowledgement have both occurred. | The payment can be treated as confirmed by the sender. |

A missing acknowledgement is therefore **not automatically interpreted as a failed payment**. This lets the simulation represent the difference between the settlement rail's state and an institution's observed state.

---

## What KUBERA includes

### 1. Live systemic-risk terminal

- Interactive 3D network of financial institutions and payment relationships.
- Institution selection and inspection.
- Live simulation clock and start, pause, resume, reset, and speed controls.
- Network edges with active volume, delayed acknowledgements, uncertainty, and congestion.
- Event feed and critical liquidity alerts.
- Institution-level liquidity, queue, settlement, and agent-behaviour state.

### 2. Multi-agent payment simulation

Each institution has its own liquidity position, payment queues, obligations, settlement activity, stress level, and decision policy.

The engine models actions including:

- `WAIT`
- `RETRY`
- `RESERVE_LIQUIDITY`
- `DEFER`
- `REROUTE`
- `RELEASE_RESERVE`

The simulation tracks payment initiation, execution, acknowledgement delays, uncertain states, retries, duplicate debits, reservations, deferrals, rerouting, settlement, and liquidity shortfalls.

### 3. Experiment Studio

Configure experiments across four parameter groups:

| Group | Parameters |
|---|---|
| Financial network | Institution count, connectivity, initial liquidity, liquidity distribution, payment arrival rate, average payment size |
| Acknowledgement uncertainty | Delay probability, delay distribution, mean delay, execution uncertainty, recovery behaviour |
| Agent behaviour | Retry policy, wait timeout, reservation policy, reservation ratio, decision threshold, decision noise, rerouting |
| Correlation | Shared-information correlation, decision-noise correlation, policy similarity, correlated-response probability |

Save, duplicate, and apply experiment configurations. Run a live simulation or a repeated experiment batch.

### 4. Seven scenario presets

KUBERA includes seven predefined experimental scenarios:

1. **Baseline** — low acknowledgement latency and no speculative retries or precautionary hoarding.
2. **Acknowledgement Delay** — delayed confirmations and elevated in-transit opacity.
3. **Execution Uncertainty** — ambiguous post-execution states and delayed recovery.
4. **Retry Behaviour** — resubmission of unconfirmed payments and potential duplicate debits.
5. **Liquidity Reservation** — precautionary withholding of funds against uncertain obligations.
6. **Correlated Decisions** — shared signals, similar policies, and synchronized agent responses.
7. **Combined Stress** — interacting acknowledgement, retry, reservation, and correlation mechanisms.

Each preset changes the simulation configuration. Outcomes are generated by the engine; the preset hypothesis is not treated as a guaranteed result.

### 5. Research analytics

Simulation runs record metrics including:

- Available, reserved, and unconfirmed liquidity.
- Liquidity utilisation and cumulative/period shortfall.
- Backlog count, backlog value, and queue length.
- Acknowledgement confirmations, delays, uncertainty, and average delay.
- Incoming, outgoing, completed, retried, duplicate, deferred, and rerouted transactions.
- Throughput, stressed institutions, congestion, and decision correlation.
- Completion rate and institution-level stress.

The analytics layer includes descriptive summaries, repetition statistics, 95% confidence intervals, Pearson correlation matrices, and run comparisons. The comparison utilities include a Welch two-sample test approximation and explicitly flag when the repetition count is insufficient for hypothesis testing.

### 6. Compare Runs and Research History

- Compare saved experiment runs.
- Inspect summary metrics and time-series behaviour.
- Generate matched-seed baseline and combined-stress comparisons.
- Reopen historical runs and duplicate their configurations.
- Retain experiment configuration, seed, dataset reference, repetition summaries, and selected event/transaction/decision samples.

### 7. Dataset Manager

- Three built-in synthetic datasets for baseline, high-latency stress, and cross-border corridor examples.
- Import CSV datasets.
- Preview and map columns for timestamps, senders, receivers, amounts, acknowledgement status/delay, and liquidity.
- Validate required fields, timestamps, and numeric amounts.
- Inspect dataset metadata and derived descriptive statistics.
- Rename, duplicate, select, and remove datasets.

**Data note:** uploaded CSVs are currently managed as imported research datasets and metadata in the local workspace. The multi-agent simulation itself is generated by the seeded simulation engine from experiment parameters; importing a CSV does not mean the engine replays every uploaded transaction as a historical event stream.

### 8. Exports and workspace portability

Export available simulation data as CSV, including:

- Transactions.
- Simulation events.
- Institution liquidity.
- Agent decisions.
- Time-series metrics.
- Repetition statistics.
- Run comparisons.

Export research reports as PDF, including experiment configuration, summary metrics, charts, and comparison context where provided. Export and import workspace backups in JSON to move datasets, saved configurations, and runs between local sessions.

---

## How the simulation works

At a high level, each simulation period advances the network through a seeded sequence of events and agent decisions.

```mermaid
flowchart TD
    A[Experiment configuration] --> B[Seeded network initialisation]
    B --> C[Payment arrivals]
    C --> D[Settlement and liquidity checks]
    D --> E[Execution state update]
    E --> F[Acknowledgement process]
    F --> G[Institution observes current information]
    G --> H[Agent policy decision]
    H --> I[Wait / Retry / Reserve / Defer / Reroute]
    I --> J[Update liquidity, queues and network]
    J --> K[Record events, decisions and time series]
    K --> L{More periods?}
    L -- Yes --> C
    L -- No --> M[Run summary and research outputs]
```

The implementation uses a deterministic seeded pseudo-random number generator so a fixed configuration and seed can reproduce a simulation trajectory. Repeated experiment batches use offset seeds to explore variation across replications.

---

## Reproducibility and experimental design

Reproducibility is built into the simulation workflow:

- **Seeded randomness:** experiment configurations store an integer seed.
- **Saved configurations:** parameter settings can be saved and duplicated.
- **Repeated runs:** configure the number of Monte Carlo repetitions.
- **Run metadata:** retain scenario, dataset label, seed, configuration, and run timestamp.
- **Statistical summaries:** calculate mean, median, standard deviation, minimum, maximum, and 95% confidence intervals across repetitions.
- **Matched-seed comparisons:** the comparison workflow can generate baseline and combined-stress runs using the same seed.

Statistical outputs should be interpreted in light of the number of repetitions, model assumptions, and the approximations used by the implementation.

---

## Architecture

KUBERA is a browser-based React application with a modular simulation and research engine.

```text
Kubera/
├── src/
│   ├── components/
│   │   ├── HeroNetwork3D
│   │   └── ui
│   ├── engine/
│   │   ├── datasets.ts
│   │   ├── exporters.ts
│   │   ├── prng.ts
│   │   ├── scenarios.ts
│   │   ├── simulation.ts
│   │   ├── statistics.ts
│   │   └── types.ts
│   ├── pages/
│   │   ├── LandingPage.tsx
│   │   ├── LoginPage.tsx
│   │   ├── DashboardPage.tsx
│   │   ├── ExperimentStudioPage.tsx
│   │   ├── ResearchAnalyticsPage.tsx
│   │   ├── CompareRunsPage.tsx
│   │   ├── DatasetManagerPage.tsx
│   │   ├── ResearchHistoryPage.tsx
│   │   └── AboutPage.tsx
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── index.html
├── package.json
└── vite.config.ts
```

### Technology

| Technology | Role |
|---|---|
| React 19 + TypeScript | Application UI and typed domain model |
| Vite 8 | Development server and production build |
| Three.js | 3D financial-network visualisation |
| Tailwind CSS 4 | Styling and responsive layout |
| Recharts 3 | Research charts and time-series visualisation |
| Papa Parse | CSV parsing |
| jsPDF + jsPDF-AutoTable | PDF report generation |
| Lucide React | Interface icons |

### Application model

- The simulation engine runs in the browser and advances incrementally for the live terminal.
- Batch experiments and statistical summaries are computed client-side.
- Local storage persists the demo session, datasets, saved configurations, run history, and onboarding state.
- Web deployment serves the frontend; the current project does not require a separate hosted simulation API.

---

## Run locally

### Prerequisites

- Node.js **22.x**
- npm

### Installation

```bash
git clone https://github.com/ns-vr/Kubera.git
cd Kubera
npm install
npm run dev
```

Open the local Vite URL printed in your terminal (the development script uses port `3000`).

### Available scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create the production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run TypeScript type-checking with `tsc --noEmit` |

No external API key is required by the current application scripts.

---

## Research questions KUBERA can help explore

- How does acknowledgement delay change the gap between actual settlement and an institution's observed payment state?
- Under what conditions can retries of executed-but-unconfirmed payments create duplicate debits?
- How do precautionary liquidity reservations affect circulating liquidity and payment queues?
- How do network connectivity and initial liquidity distribution shape the propagation of local stress?
- Do shared information, policy similarity, and correlated decision noise change system-level outcomes?
- Which mechanisms matter most when acknowledgement uncertainty, retries, and reservations interact?

These are experimental questions, not pre-established conclusions. The platform is designed to make assumptions configurable and outcomes inspectable.

---

## Limitations and responsible use

KUBERA is an **experimental research prototype**, not a production payment system, a calibrated replica of a specific central-bank RTGS network, or a financial-risk forecasting product.

- Built-in datasets are synthetic.
- The simulation is a stylised agent-based model; real payment systems have institutional, legal, operational, and settlement mechanisms not fully represented here.
- Uploaded CSVs are parsed, validated, mapped, and stored in the local dataset library; the current simulation engine generates its own seeded payment activity rather than replaying uploaded rows directly.
- The local demo sign-in is not production authentication.
- Workspace persistence uses browser local storage and is device/browser-specific.
- Statistical tests and confidence intervals are implementation-level approximations and should not replace independent statistical review.
- Simulated outcomes are conditional on model assumptions and should not be interpreted as evidence of real-world causal effects.

Do not upload confidential, personally identifiable, or sensitive financial data.

---

## Future research directions

Potential extensions include calibrated empirical payment-flow replay, richer settlement protocols, agent-policy optimisation, sensitivity and ablation studies, alternative network topologies, and independent validation against documented payment-system behaviour.

---

## License

The source files include Apache-2.0 SPDX headers. Check the repository's license file for the project-wide licensing terms.

---

<div align="center">

**KUBERA — The Execution Paradox**

*When a payment has happened, but the system does not yet know it.*

[Launch the platform](https://kubera-six-hazel.vercel.app/) · [Explore the code](https://github.com/ns-vr/Kubera)

</div>
