/**
 * CyberFort — DoS Defense curriculum.
 *
 * One data file that drives the whole course player. Modules hold lessons;
 * each lesson has a `type` the CoursePlayer knows how to render:
 *
 *   observe     — a live-attack showcase (what a flood looks like)
 *   video       — an embedded YouTube briefing (+ takeaways)
 *   reading     — multi-section text, optional command block + links
 *   quiz        — inline knowledge check (one or more questions)
 *   lab         — the REAL Bulwark VM lab (guided mission + live desktop)
 *   exam        — the final, graded multiple-choice exam
 *   certificate — the completion certificate
 *
 * The attacker IP shown in commands is the lab default (192.168.56.1); the
 * CoursePlayer swaps in the live value from the backend when a box is running.
 */

export const ATTACKER_IP = "192.168.56.1";

export const MODULES = [
  // ======================================================================
  {
    id: "m1",
    code: "MODULE 01",
    title: "Understand the Threat",
    subtitle: "What a Denial-of-Service attack is and how it works",
    lessons: [
      {
        id: "m1-see-attack",
        type: "observe",
        live: true,
        title: "See the Attack in Action",
        duration: "3 min",
        intro:
          "Before any theory, watch what a denial-of-service attack actually looks like. Spawn the Bulwark Windows VM below and watch the real UDP flood hit it live — a single source hammering the host with thousands of packets per second until real users can no longer get through.",
        points: [
          "A single source IP is sending a flood of packets to one host.",
          "The inbound packet rate spikes far above normal traffic.",
          "Legitimate connections slow down, time out, or fail entirely.",
          "The defender's job: find that source and drop it at the firewall."
        ],
        outro:
          "That red spike is the whole game. Everything in this course builds toward finding the source address behind it and shutting it down fast."
      },
      {
        id: "m1-what-is-dos",
        type: "video",
        title: "What Is a Denial-of-Service Attack?",
        duration: "4 min",
        youtubeId: "z503nLsfe5s",
        summary:
          "A short briefing on the core idea: an attacker generates so much traffic or so many requests that a service can no longer answer legitimate users.",
        takeaways: [
          "DoS = Denial of Service: make a system unavailable to its real users.",
          "The attacker wins by exhausting a resource — bandwidth, connections, CPU, or memory.",
          "No data is necessarily stolen; the damage is downtime and lost trust.",
          "Defenders respond by filtering the abusive traffic as close to the edge as possible."
        ]
      },
      {
        id: "m1-how-flood-works",
        type: "reading",
        title: "How a Packet Flood Works",
        duration: "6 min",
        summary:
          "A flood is the simplest and most common form of DoS. The attacker sends a continuous stream of packets at a target faster than the target can process them.",
        sections: [
          {
            heading: "Exhausting a finite resource",
            body: [
              "Every host has limits: the network card can only receive so many packets per second, the OS keeps a finite table of connections, and the CPU can only process so many interrupts. A flood aims to push one of those limits past its breaking point.",
              "When the queue of unprocessed packets fills up, the host starts dropping traffic — including the legitimate requests from real users. To an outside observer the service simply stops responding."
            ]
          },
          {
            heading: "SYN floods vs UDP floods",
            body: [
              "A SYN flood abuses the TCP handshake: the attacker sends a storm of connection requests (SYN) but never completes them, leaving half-open connections that tie up the server's connection table.",
              "A UDP flood is even simpler — UDP is connectionless, so the attacker just fires packets at a port as fast as possible. Our lab uses a rate-limited UDP flood so the spike is clearly visible without wedging the VM."
            ]
          }
        ]
      },
      {
        id: "m1-dos-vs-ddos",
        type: "reading",
        title: "DoS vs DDoS",
        duration: "5 min",
        summary:
          "The difference between a single-source attack and a distributed one changes everything about how you defend.",
        sections: [
          {
            heading: "One attacker vs thousands",
            body: [
              "A plain DoS comes from a single source. That makes it loud but also easy to stop: there is exactly one address to block.",
              "A distributed DoS (DDoS) comes from many sources at once — often a botnet of thousands of compromised machines. There is no single IP to block, and the combined traffic can be enormous."
            ]
          },
          {
            heading: "Why this course starts with single-source",
            body: [
              "The Bulwark lab is a single-source DoS: the attacker is one host on the isolated network. Blocking that one IP ends the attack completely, which makes it the perfect place to learn the triage-and-block reflex.",
              "Module 4 covers what changes when the attack is distributed, and why a host firewall rule is only the first layer of a real defense."
            ]
          }
        ]
      },
      {
        id: "m1-attack-types",
        type: "reading",
        title: "Three Layers of Flood Attacks",
        duration: "6 min",
        summary:
          "Flood attacks are usually grouped by which layer of the stack they target. Knowing the category tells you where to defend.",
        sections: [
          {
            heading: "Volumetric attacks",
            body: [
              "These aim to saturate bandwidth with sheer volume — UDP floods, ICMP floods, and amplification attacks. Measured in bits per second (bps). Defended with upstream capacity and scrubbing."
            ]
          },
          {
            heading: "Protocol attacks",
            body: [
              "These exhaust connection-state resources on servers and firewalls — SYN floods, fragmented packet attacks. Measured in packets per second (pps). Defended with SYN cookies, connection limits, and firewall rules."
            ]
          },
          {
            heading: "Application-layer attacks",
            body: [
              "These target the application itself with seemingly valid requests — HTTP floods that hammer an expensive endpoint. Measured in requests per second (rps). Defended with rate limiting, WAFs, and caching."
            ]
          }
        ]
      },
      {
        id: "m1-impact",
        type: "reading",
        title: "Why DoS Matters",
        duration: "4 min",
        summary:
          "DoS attacks rarely breach data, but their business impact is real and immediate.",
        sections: [
          {
            heading: "Downtime is the damage",
            body: [
              "An outage during business hours means lost revenue, missed SLAs, and support teams buried in tickets. For public services, it can mean people cannot reach something they depend on.",
              "DoS is also used as a smokescreen — flooding one system to distract defenders while a quieter intrusion happens elsewhere. Treat a flood as an incident, not just a nuisance."
            ]
          }
        ],
        links: [
          { label: "CISA · Understanding Denial-of-Service Attacks", url: "https://www.cisa.gov/news-events/news/understanding-denial-service-attacks" },
          { label: "Cloudflare · What is a DDoS attack?", url: "https://www.cloudflare.com/learning/ddos/what-is-a-ddos-attack/" }
        ]
      },
      {
        id: "m1-quiz-fundamentals",
        type: "quiz",
        title: "Knowledge Check: Attack Fundamentals",
        duration: "3 min",
        questions: [
          {
            q: "What is the primary goal of a denial-of-service attack?",
            options: [
              { id: "a", label: "Steal data from a database" },
              { id: "b", label: "Make a service unavailable to its legitimate users" },
              { id: "c", label: "Install a backdoor for later access" }
            ],
            correct: "b",
            explain: "DoS is about availability — exhausting a resource so real users cannot be served."
          },
          {
            q: "What chiefly distinguishes a DDoS attack from a plain DoS attack?",
            options: [
              { id: "a", label: "It uses many distributed sources instead of one" },
              { id: "b", label: "It only targets Windows hosts" },
              { id: "c", label: "It always steals credentials first" }
            ],
            correct: "a",
            explain: "Distributed = many sources at once, so there is no single IP to block."
          }
        ]
      },
      {
        id: "m1-lab-flood",
        type: "reading",
        title: "Anatomy of the Lab Flood",
        duration: "5 min",
        summary:
          "Our lab attacker is the CyberFort host itself, sitting on an isolated host-only network with the Windows target. It launches a deliberately rate-limited UDP flood.",
        sections: [
          {
            heading: "Why rate-limited",
            body: [
              "An unthrottled flood would wedge the VM so badly that its own desktop stream would freeze. The lab caps the flood at roughly 2,000 small packets per second — enough to show a clear, obvious spike in Task Manager while leaving the desktop usable so you can defend from it.",
              "This keeps the exercise safe and watchable: you see the attack happen live, then fix it live."
            ]
          },
          {
            heading: "Everything stays local",
            body: [
              "The target and attacker share a VirtualBox host-only network with no bridged or NAT adapter, so flood traffic never leaves the machine. The backend even refuses to launch the attack if it detects the VM can still reach the internet."
            ]
          }
        ]
      },
      {
        id: "m1-signals",
        type: "reading",
        title: "Signals of an Attack",
        duration: "5 min",
        summary:
          "Before you can stop a flood you have to recognise one. These are the signs you will learn to read.",
        sections: [
          {
            heading: "What to watch",
            body: [
              "A sudden, sustained spike in inbound packets-per-second or bandwidth on one interface.",
              "A single remote address accounting for most of that traffic.",
              "Legitimate services timing out, connection tables filling, CPU pinned on network interrupts.",
              "In the lab, a red 'Network Attack Monitor' window on the target desktop prints the live rate and the source IP for you."
            ]
          }
        ]
      },
      {
        id: "m1-quiz-review",
        type: "quiz",
        title: "Module 1 Review",
        duration: "3 min",
        questions: [
          {
            q: "A UDP flood primarily overwhelms the target by…",
            options: [
              { id: "a", label: "Completing millions of valid logins" },
              { id: "b", label: "Sending connectionless packets faster than the host can process them" },
              { id: "c", label: "Encrypting the host's files" }
            ],
            correct: "b",
            explain: "UDP is connectionless; the attacker just fires packets as fast as possible."
          },
          {
            q: "Which single fact makes a single-source DoS easy to stop?",
            options: [
              { id: "a", label: "There is exactly one source IP to block" },
              { id: "b", label: "It only lasts a few seconds" },
              { id: "c", label: "Windows blocks it automatically" }
            ],
            correct: "a",
            explain: "One source means one firewall rule ends the attack."
          }
        ]
      },
      {
        id: "m1-lab-observe",
        type: "lab",
        live: false,
        title: "Lab: Spot a Flood on Your Own Machine",
        duration: "8 min",
        points: 20,
        objective:
          "Use only built-in Windows tools to watch your inbound packet rate — the exact signal that explodes during a flood. This drill is read-only: it changes nothing on your PC.",
        mission: [
          {
            title: "Open PowerShell",
            body: "Press Win + X and choose Windows PowerShell or Terminal. No administrator rights are needed for this drill. First, list your network adapters and find the one whose status is Up.",
            command: { title: "PowerShell — list adapters", text: "Get-NetAdapter | Select-Object Name, Status, LinkSpeed" }
          },
          {
            title: "Note your active adapter",
            body: "Find the adapter with Status 'Up' — usually named 'Ethernet' or 'Wi-Fi'. You will use its name in the next command, so write it down."
          },
          {
            title: "Read the packet counters",
            body: "Read the total packets your adapter has received. Run this twice, a few seconds apart — the difference between the two numbers is roughly how many packets arrived in that gap. Replace Ethernet with your adapter's name.",
            command: { title: "PowerShell — adapter statistics", text: "Get-NetAdapterStatistics -Name \"Ethernet\" | Select-Object ReceivedUnicastPackets, ReceivedBytes" }
          },
          {
            title: "Watch the live rate",
            body: "Now sample the live 'Packets Received/sec' counter five times. During normal use this stays low; during a flood it jumps by orders of magnitude. This is the single number a defender watches.",
            command: { title: "PowerShell — live packets/sec", text: "typeperf \"\\Network Interface(*)\\Packets Received/sec\" -sc 5" }
          }
        ],
        gate: {
          title: "Submit Your Findings",
          prompt: "Paste the output of the typeperf command (or your two ReceivedUnicastPackets numbers) — or explain in a sentence what 'Packets Received/sec' tells a defender during a flood.",
          mustInclude: ["packet", "/sec", "received"],
          minChars: 40,
          success: "Logged — you can now read the signal a flood produces. Mark the lab complete below.",
          hint: "typeperf prints a timestamped column of Packets Received/sec; during a flood that value spikes far above its idle baseline."
        }
      }
    ]
  },

  // ======================================================================
  {
    id: "m2",
    code: "MODULE 02",
    title: "Read the Battlefield",
    subtitle: "Triage basics: find the target IP, the attacker IP, and read the monitor",
    lessons: [
      {
        id: "m2-two-facts",
        type: "reading",
        title: "Your Two Key Facts",
        duration: "4 min",
        summary:
          "Every flood-defense decision rests on two addresses: the IP of the machine being attacked (the target), and the IP doing the attacking (the source). Get both and the fix is almost automatic.",
        sections: [
          {
            heading: "Target IP and Attacker IP",
            body: [
              "The TARGET IP is your own host's address on the network under attack — you need it to confirm the traffic is really aimed at you.",
              "The ATTACKER IP is the single remote source driving the flood — this is the address your firewall rule will block.",
              "In the Bulwark lab the attacker is the CyberFort host at " + ATTACKER_IP + ", and the target is the Windows VM. Confirm both before you touch the firewall."
            ]
          }
        ]
      },
      {
        id: "m2-find-target-ip",
        type: "reading",
        title: "Finding the Target (Victim) IP",
        duration: "5 min",
        summary:
          "First, confirm your own host's address on the attacked network so you know the flood is aimed at you.",
        sections: [
          {
            heading: "On Windows",
            body: [
              "Open PowerShell and list the interface addresses. The host-only adapter's IPv4 address is your target IP."
            ]
          }
        ],
        command: {
          title: "Windows PowerShell — list this host's IPs",
          text: "Get-NetIPAddress -AddressFamily IPv4 | Select-Object InterfaceAlias, IPAddress"
        }
      },
      {
        id: "m2-find-attacker-ip",
        type: "reading",
        title: "Finding the Attacker's Source IP",
        duration: "6 min",
        summary:
          "Now identify the single remote address behind the flood. This is the address you will block.",
        sections: [
          {
            heading: "Read it from the monitor",
            body: [
              "The fastest route in the lab: the red 'Network Attack Monitor' window on the target desktop prints the live packets-per-second and the Source IP. In Bulwark that source is " + ATTACKER_IP + "."
            ]
          },
          {
            heading: "Confirm it yourself",
            body: [
              "In the field you would verify with a live view of active endpoints or a short packet capture, looking for the one remote address generating an abnormal rate to a single port."
            ]
          }
        ],
        command: {
          title: "Windows PowerShell — see active UDP endpoints",
          text: "Get-NetUDPEndpoint | Sort-Object -Property LocalPort | Format-Table -AutoSize"
        }
      },
      {
        id: "m2-read-monitor",
        type: "observe",
        title: "Reading the Live Attack Monitor",
        duration: "3 min",
        intro:
          "The attack monitor is your primary instrument during the lab. Learn to read it at a glance: the big number is the inbound packet rate, and the Source IP is your block target.",
        points: [
          "Inbound Packet Rate — how hard the host is being hit right now.",
          "Source IP — the single address to block (" + ATTACKER_IP + " in Bulwark).",
          "Target Port — where the flood is aimed.",
          "Status — degraded under attack, healthy once you block the source."
        ],
        outro:
          "When your block rule lands, the rate drops to near zero and the status flips back to healthy. That is your success signal."
      },
      {
        id: "m2-spot-spike",
        type: "reading",
        title: "Spotting the Spike in Task Manager",
        duration: "4 min",
        summary:
          "You do not need special tools to see a flood on Windows — Task Manager shows it immediately.",
        sections: [
          {
            heading: "Where to look",
            body: [
              "Open Task Manager → Performance → Ethernet (the host-only adapter). Under attack, the throughput graph jumps and holds high.",
              "Resource Monitor goes further, breaking traffic down per process and per remote address — useful when the source is not already obvious."
            ]
          }
        ]
      },
      {
        id: "m2-firewall-101",
        type: "reading",
        title: "Host Firewalls 101",
        duration: "6 min",
        summary:
          "A host-based firewall runs on the machine itself and decides, per packet, what the OS kernel will accept. It is your fastest, most surgical response to a single abusive source.",
        sections: [
          {
            heading: "Why defend at the host",
            body: [
              "Perimeter firewalls miss traffic that originates inside the network or on the same subnet. A host firewall is the last, closest layer — and because the rule lives on the target, it takes effect instantly.",
              "In an active incident that speed is the point: block the source now, plan the long-term fix after."
            ]
          }
        ]
      },
      {
        id: "m2-allow-deny",
        type: "reading",
        title: "Allow, Deny & Default-Deny",
        duration: "5 min",
        summary:
          "Firewall rules either allow or deny traffic matching a pattern — direction, protocol, port, and remote address.",
        sections: [
          {
            heading: "Default-deny posture",
            body: [
              "A well-run host blocks all inbound traffic unless a rule explicitly allows it, so only intended services are reachable.",
              "Modern firewalls are stateful: once you allow an outbound connection, its return traffic is permitted automatically — you rarely need a matching inbound rule for traffic you started."
            ]
          }
        ]
      },
      {
        id: "m2-rule-order",
        type: "reading",
        title: "Rule Order & Precedence",
        duration: "5 min",
        summary:
          "A block only helps if it is evaluated before whatever is currently letting the traffic in.",
        sections: [
          {
            heading: "First match wins",
            body: [
              "On Linux (iptables/ufw) rules are matched top to bottom, so you insert an emergency block at position 1 — ahead of any broad allow rule.",
              "Windows Defender Firewall is different: an explicit Block rule wins over an Allow rule for the same traffic, so a new inbound block for the attacker's IP takes precedence immediately."
            ]
          }
        ]
      },
      {
        id: "m2-quiz-triage",
        type: "quiz",
        title: "Knowledge Check: Triage",
        duration: "3 min",
        questions: [
          {
            q: "Which two facts do you confirm before writing a block rule?",
            options: [
              { id: "a", label: "The target (victim) IP and the attacker (source) IP" },
              { id: "b", label: "The attacker's hostname and MAC vendor" },
              { id: "c", label: "The CPU model and RAM size" }
            ],
            correct: "a",
            explain: "You confirm the flood is aimed at you (target IP) and identify the one source to block (attacker IP)."
          },
          {
            q: "On Windows Defender Firewall, how does a new inbound Block rule for the attacker behave against existing Allow rules?",
            options: [
              { id: "a", label: "It is ignored until reboot" },
              { id: "b", label: "An explicit Block wins over Allow for the same traffic" },
              { id: "c", label: "It only works in Safe Mode" }
            ],
            correct: "b",
            explain: "On Windows, an explicit Block takes precedence over Allow for matching traffic."
          }
        ]
      },
      {
        id: "m2-prelab",
        type: "reading",
        title: "Pre-Lab Checklist",
        duration: "3 min",
        summary:
          "You are about to enter the live lab. Here is exactly what you will do, in order.",
        sections: [
          {
            heading: "Before you spawn",
            body: [
              "1. Spawn Bulwark and watch the Windows desktop stream in.",
              "2. Wait for the attack to start — the monitor turns red and the packet rate spikes.",
              "3. Read the Source IP from the monitor and confirm it in the checkpoint.",
              "4. Open a NEW PowerShell as Administrator on the target.",
              "5. Run the New-NetFirewallRule block command for that IP.",
              "6. Watch the rate drop to zero — you have held the box."
            ]
          }
        ]
      },
      {
        id: "m2-lab-triage",
        type: "lab",
        live: false,
        title: "Lab: Map Your Battlefield",
        duration: "8 min",
        points: 20,
        objective:
          "Pull your two key triage facts from your own machine — your host IPv4 and the busiest remote address — using read-only commands. Nothing is changed or blocked.",
        mission: [
          {
            title: "Find your host IPv4",
            body: "List your IPv4 addresses. Your 'target IP' is the address on your active adapter — not 127.0.0.1 (loopback). This is the address you would use to confirm a flood is aimed at you.",
            command: { title: "PowerShell — your IPv4 addresses", text: "Get-NetIPAddress -AddressFamily IPv4 | Select-Object InterfaceAlias, IPAddress" }
          },
          {
            title: "Cross-check with ipconfig",
            body: "Confirm the same address a second way. Look at the 'IPv4 Address' line under your active adapter — it should match what you found above.",
            command: { title: "Command — ipconfig", text: "ipconfig" }
          },
          {
            title: "List who is connected",
            body: "List your established connections. In an incident you scan this table for one remote address that appears far more than any other — that repetition is the tell.",
            command: { title: "PowerShell — established connections", text: "Get-NetTCPConnection -State Established | Select-Object LocalAddress, RemoteAddress, RemotePort | Sort-Object RemoteAddress" }
          },
          {
            title: "Spot the busiest source",
            body: "Group those connections by remote address and sort by count. The address at the top — the one with the highest Count — is the prime suspect a defender would block.",
            command: { title: "PowerShell — top remote addresses", text: "Get-NetTCPConnection -State Established | Group-Object RemoteAddress | Sort-Object Count -Descending | Select-Object Count, Name -First 5" }
          }
        ],
        gate: {
          title: "Submit Your Two Facts",
          prompt: "Paste your host's IPv4 address and the top RemoteAddress from the last command — or explain which address you would block in a real flood and why.",
          minChars: 25,
          success: "Logged — you have both triage facts in hand. Mark the lab complete below.",
          hint: "Your target IP is the IPv4 on your Up adapter; the attacker IP in a real flood would be the RemoteAddress with an abnormally high Count."
        }
      }
    ]
  },

  // ======================================================================
  {
    id: "m3",
    code: "MODULE 03",
    title: "Live Fire: Defend Bulwark",
    subtitle: "Hands-on — spawn the real VM, watch the flood, and hold the box",
    lessons: [
      {
        id: "m3-brief",
        type: "reading",
        title: "Lab Brief & Safety",
        duration: "4 min",
        summary:
          "This is a real virtual machine, not a simulation. You are about to spawn an isolated Windows 10 target, watch a live flood, and defend it from its own desktop — streamed into this page.",
        sections: [
          {
            heading: "What's real here",
            body: [
              "A real VirtualBox Windows VM boots on an isolated host-only network. The CyberFort host launches a real, rate-limited UDP flood at it. Your firewall rule is scored by reading the VM's actual PowerShell transcript — so you must run the real command on the real desktop.",
              "Everything is contained to this machine. When you finish, Stop & Reset reverts the VM to a clean snapshot."
            ]
          }
        ]
      },
      {
        id: "lab-defense",
        type: "lab",
        live: true,
        title: "Live Lab: Hold the Box",
        duration: "15 min",
        points: 100,
        summary:
          "Spawn Bulwark, watch the flood, verify the attacker IP, and block it with New-NetFirewallRule. The guided mission panel walks you through each step; the box is held the instant your rule lands.",
        gate: {
          title: "Debrief: What Happened",
          prompt: "Once the box shows HELD, debrief in a sentence or two: which Source IP did you block, which command did you run, and how did you know the flood stopped?",
          minChars: 40,
          success: "Debrief logged — box held and understood. Mark the lab complete below.",
          hint: "You read the Source IP from the monitor and blocked it with New-NetFirewallRule; the packet rate fell to about zero and the status turned healthy."
        }
      },
      {
        id: "m3-reflect",
        type: "reading",
        title: "After the Block: What Happened",
        duration: "4 min",
        summary:
          "You just dropped an attacker at the kernel edge. Here is what changed under the hood.",
        sections: [
          {
            heading: "From flooded to healthy",
            body: [
              "The moment your inbound Block rule for the attacker's IP existed, Windows began discarding every packet from that source before it reached the network stack. The inbound rate collapsed and legitimate traffic was restored instantly — no reboot, no service restart.",
              "That is the power of a host firewall: a single, targeted rule that takes effect immediately."
            ]
          }
        ]
      },
      {
        id: "m3-quiz",
        type: "quiz",
        title: "Knowledge Check: The Defense",
        duration: "3 min",
        questions: [
          {
            q: "Why must the block command be run in PowerShell (not Command Prompt) in this lab?",
            options: [
              { id: "a", label: "Command Prompt cannot create firewall rules at all" },
              { id: "b", label: "The range scores you by reading the PowerShell session transcript" },
              { id: "c", label: "PowerShell is faster" }
            ],
            correct: "b",
            explain: "Detection reads the in-guest PowerShell transcript, so the command must run in an elevated PowerShell session."
          }
        ]
      }
    ]
  },

  // ======================================================================
  {
    id: "m4",
    code: "MODULE 04",
    title: "Block the Attacker",
    subtitle: "Firewall deep dive, verification, cleanup, and the DDoS reality",
    lessons: [
      {
        id: "m4-newrule",
        type: "reading",
        title: "New-NetFirewallRule, Explained",
        duration: "6 min",
        summary:
          "The modern, scriptable way to create a Windows firewall rule. Every parameter in the block command has a job.",
        sections: [
          {
            heading: "Parameter by parameter",
            body: [
              "-DisplayName names the rule so you can find and remove it later.",
              "-Direction Inbound scopes it to incoming traffic only.",
              "-RemoteAddress is the attacker's IP — the one address the rule matches.",
              "-Action Block drops every packet that matches the rule."
            ]
          }
        ],
        command: {
          title: "Windows PowerShell (Admin) — block the flood source",
          text: 'New-NetFirewallRule -DisplayName "Block attacker" -Direction Inbound -RemoteAddress ' + ATTACKER_IP + ' -Action Block'
        }
      },
      {
        id: "m4-why-ps-admin",
        type: "reading",
        title: "Why PowerShell, and Why Admin",
        duration: "4 min",
        summary:
          "Creating a firewall rule changes system state, so it needs elevation — and in this lab, PowerShell specifically.",
        sections: [
          {
            heading: "Elevation",
            body: [
              "Windows Firewall is a protected system setting; only an elevated (Administrator) session can add a rule. Right-click PowerShell → Run as administrator.",
              "The lab also scores by reading the PowerShell transcript, so running the command in an elevated PowerShell is both necessary and what gets you the points."
            ]
          }
        ]
      },
      {
        id: "m4-netsh",
        type: "reading",
        title: "The Legacy netsh Equivalent",
        duration: "4 min",
        summary:
          "Older runbooks use netsh advfirewall. It still works on Windows 10 and is handy where the PowerShell NetSecurity module is unavailable.",
        sections: [
          {
            heading: "Same rule, older syntax",
            body: [
              "netsh produces the same inbound block as New-NetFirewallRule. New-NetFirewallRule is the modern, scriptable replacement this course standardises on."
            ]
          }
        ],
        command: {
          title: "Legacy netsh (Admin)",
          text: 'netsh advfirewall firewall add rule name="Block attacker" dir=in action=block remoteip=' + ATTACKER_IP
        }
      },
      {
        id: "m4-verify",
        type: "reading",
        title: "Verifying the Rule",
        duration: "4 min",
        summary:
          "Never assume a rule took effect — confirm it exists and that the traffic actually stopped.",
        sections: [
          {
            heading: "Two checks",
            body: [
              "Confirm the rule object exists, and watch the inbound packet rate on the monitor fall to near zero. If the rate stays high, the rule's RemoteAddress or Direction is probably wrong."
            ]
          }
        ],
        command: {
          title: "Windows PowerShell — confirm the rule",
          text: 'Get-NetFirewallRule -DisplayName "Block attacker"'
        }
      },
      {
        id: "m4-cleanup",
        type: "reading",
        title: "Removing the Rule (Cleanup)",
        duration: "3 min",
        summary:
          "When the incident is over, remove temporary blocks so you do not leave stale rules behind that outlast the threat.",
        sections: [
          {
            heading: "Tidy up",
            body: [
              "Remove the rule by its DisplayName once the attack has stopped. Stale emergency blocks accumulate and can later cause confusing connectivity issues."
            ]
          }
        ],
        command: {
          title: "Windows PowerShell — remove the rule",
          text: 'Remove-NetFirewallRule -DisplayName "Block attacker"'
        }
      },
      {
        id: "m4-confirm-mitigation",
        type: "reading",
        title: "Confirming Mitigation",
        duration: "3 min",
        summary:
          "Mitigation is proven by data, not hope. The packet rate dropping is your evidence.",
        sections: [
          {
            heading: "The success signal",
            body: [
              "On the attack monitor, the inbound rate falls from thousands of packets per second to roughly zero, and the status flips from degraded to healthy. In the course player, the box state flips to HELD and your score lands."
            ]
          }
        ]
      },
      {
        id: "m4-ddos",
        type: "reading",
        title: "When One Block Isn't Enough",
        duration: "5 min",
        summary:
          "Blocking one IP defeats a single-source flood. A distributed attack needs more.",
        sections: [
          {
            heading: "The DDoS problem",
            body: [
              "If the flood comes from thousands of sources, or from spoofed addresses, there is no single IP to block — and the combined volume can exceed your link capacity before any host rule matters.",
              "Host firewall rules still help against the worst single offenders, but they are no longer the whole answer."
            ]
          }
        ]
      },
      {
        id: "m4-upstream",
        type: "reading",
        title: "Upstream Defenses",
        duration: "5 min",
        summary:
          "Against distributed attacks, defense moves upstream — away from the host and toward the network edge and provider.",
        sections: [
          {
            heading: "Layered mitigation",
            body: [
              "Rate limiting caps how much any source can send. Access control lists and null-routing drop known-bad ranges at the router. Provider-level scrubbing and anycast absorb volumetric traffic before it reaches you. A WAF filters application-layer floods.",
              "The host firewall you practised here is the innermost layer of that stack — fast, local, and always worth having."
            ]
          }
        ]
      },
      {
        id: "m4-research",
        type: "reading",
        title: "Research Corner",
        duration: "6 min",
        summary:
          "Authoritative references to go deeper on DoS/DDoS detection and mitigation.",
        sections: [
          {
            heading: "Read further",
            body: [
              "These sources cover attack taxonomy, real-world incidents, and vendor-neutral mitigation guidance. Bookmark them — they are the standard references defenders cite."
            ]
          }
        ],
        links: [
          { label: "CISA · Understanding Denial-of-Service Attacks", url: "https://www.cisa.gov/news-events/news/understanding-denial-service-attacks" },
          { label: "Cloudflare Learning · DDoS", url: "https://www.cloudflare.com/learning/ddos/what-is-a-ddos-attack/" },
          { label: "Microsoft Learn · New-NetFirewallRule", url: "https://learn.microsoft.com/powershell/module/netsecurity/new-netfirewallrule" },
          { label: "NIST SP 800-61 · Incident Handling Guide", url: "https://csrc.nist.gov/pubs/sp/800/61/r2/final" }
        ]
      },
      {
        id: "m4-quiz",
        type: "quiz",
        title: "Knowledge Check: Blocking",
        duration: "3 min",
        questions: [
          {
            q: "Which New-NetFirewallRule parameter sets the single source address to block?",
            options: [
              { id: "a", label: "-DisplayName" },
              { id: "b", label: "-RemoteAddress" },
              { id: "c", label: "-Action" }
            ],
            correct: "b",
            explain: "-RemoteAddress is the remote IP the rule matches."
          },
          {
            q: "Why is a single host firewall rule insufficient against a true DDoS?",
            options: [
              { id: "a", label: "There is no single source IP to block, and volume can exceed your link" },
              { id: "b", label: "Windows firewall rules expire after 60 seconds" },
              { id: "c", label: "DDoS only targets Linux" }
            ],
            correct: "a",
            explain: "Distributed sources (and spoofing) mean no single IP, and sheer volume needs upstream defense."
          }
        ]
      },
      {
        id: "m4-lab-ruleforge",
        type: "lab",
        live: false,
        title: "Lab: Forge a Block Rule (Safe Dry-Run)",
        duration: "9 min",
        points: 25,
        objective:
          "Build the exact inbound block command for a given scenario and inspect your existing rules — read-only. You will NOT create or change any rule on your own PC; the real block happens against the VM in Module 3.",
        mission: [
          {
            title: "Read the scenario",
            body: "Your host 192.168.56.20 is being flooded on UDP from a single source, 192.168.56.1. Your task: write the inbound block rule for that source.",
            note: "This is a dry run — do not run the block command on your own machine. Only the read-only inspection command in the next step is safe to run here."
          },
          {
            title: "Inspect existing rules (read-only)",
            body: "List some of your currently enabled firewall rules. This only reads the rule table — it changes nothing — and shows you the DisplayName / Direction / Action shape your new rule will follow.",
            command: { title: "PowerShell — list enabled rules (read-only)", text: "Get-NetFirewallRule -Enabled True | Select-Object DisplayName, Direction, Action -First 15" }
          },
          {
            title: "Write the block command",
            body: "Fill in -RemoteAddress with the attacker's IP from the scenario (192.168.56.1). -Direction Inbound scopes it to incoming traffic; -Action Block drops it. Run this against the VM in the live lab — not on your own PC.",
            command: { title: "Construct this (run only in the live lab)", text: "New-NetFirewallRule -DisplayName \"Block attacker\" -Direction Inbound -RemoteAddress 192.168.56.1 -Action Block" }
          },
          {
            title: "Plan verify & cleanup",
            body: "After running the real rule you confirm it exists, then remove it once the incident is over so no stale emergency block is left behind. Verify is read-only; Remove-NetFirewallRule -DisplayName \"Block attacker\" is how you clean up afterward.",
            command: { title: "Verify the rule (read-only)", text: "Get-NetFirewallRule -DisplayName \"Block attacker\"" }
          }
        ],
        gate: {
          title: "Submit Your Rule",
          prompt: "Paste the full New-NetFirewallRule command you wrote for this scenario (with the correct -RemoteAddress) — or explain which parameter actually blocks the traffic and why.",
          mustInclude: ["New-NetFirewallRule", "Block"],
          minChars: 30,
          success: "Logged — your block rule is correct in shape. Mark the lab complete below.",
          hint: "-RemoteAddress is the attacker IP (192.168.56.1); -Action Block drops it; -Direction Inbound scopes it to incoming."
        }
      }
    ]
  },

  // ======================================================================
  {
    id: "m5",
    code: "MODULE 05",
    title: "Operations Playbook & Certification",
    subtitle: "The full step-by-step, a worked example, the final exam, and your certificate",
    lessons: [
      {
        id: "m5-playbook",
        type: "reading",
        title: "The Full Incident Playbook",
        duration: "7 min",
        summary:
          "Every step of a single-source flood response, start to finish. This is the sequence you can run from memory after this course.",
        sections: [
          {
            heading: "1 · Detect",
            body: ["Notice the inbound spike on one interface and confirm legitimate traffic is degrading. Treat it as an incident."]
          },
          {
            heading: "2 · Confirm the target",
            body: ["Verify your own host's IP on the attacked network so you know the flood is aimed at you."]
          },
          {
            heading: "3 · Identify the source",
            body: ["Read the single remote address driving the flood from the monitor, active endpoints, or a short capture."]
          },
          {
            heading: "4 · Block",
            body: ["In an elevated PowerShell: New-NetFirewallRule -DisplayName \"Block attacker\" -Direction Inbound -RemoteAddress <ip> -Action Block."]
          },
          {
            heading: "5 · Verify",
            body: ["Confirm the rule exists and watch the packet rate fall to near zero and the service recover."]
          },
          {
            heading: "6 · Clean up & escalate",
            body: ["Remove temporary blocks when the threat passes. If the attack is distributed, escalate to rate limiting and upstream scrubbing."]
          }
        ]
      },
      {
        id: "m5-mockup",
        type: "reading",
        title: "Worked Example: A Real Incident",
        duration: "6 min",
        summary:
          "A narrated walkthrough of the playbook on a live flood, exactly as you would run it in the lab.",
        sections: [
          {
            heading: "Minute 0 — the alarm",
            body: ["The Ethernet graph in Task Manager jumps to a flat ceiling. The attack monitor shows 14,000+ pkt/s from a single source and the web service stops responding."]
          },
          {
            heading: "Minute 1 — triage",
            body: ["You confirm the host's own IP, then read the Source IP from the monitor: " + ATTACKER_IP + ". You note the target port is 80."]
          },
          {
            heading: "Minute 2 — the block",
            body: ["You open an elevated PowerShell and run New-NetFirewallRule for " + ATTACKER_IP + " with -Direction Inbound -Action Block. Enter."]
          },
          {
            heading: "Minute 2:05 — resolved",
            body: ["The packet rate collapses to near zero. The monitor turns green. The box is held. You note the rule name for cleanup and write up the timeline."]
          }
        ]
      },
      {
        id: "m5-mistakes",
        type: "reading",
        title: "Common Mistakes & Gotchas",
        duration: "4 min",
        summary:
          "The small errors that stop a correct-looking block from working.",
        sections: [
          {
            heading: "Watch for these",
            body: [
              "Running in a non-elevated session — the rule silently fails to create.",
              "Blocking the wrong direction (Outbound instead of Inbound).",
              "Typo in the RemoteAddress so the rule matches nothing.",
              "Blocking your own management IP and locking yourself out — always double-check the source."
            ]
          }
        ]
      },
      {
        id: "m5-lab-tabletop",
        type: "lab",
        live: false,
        title: "Lab: Incident Tabletop Drill",
        duration: "10 min",
        points: 25,
        objective:
          "Run the full six-step playbook from memory against a written scenario — no commands, just your decisions and timeline. This is how on-call engineers rehearse before the real thing.",
        mission: [
          {
            title: "The scenario",
            body: "08:14 — monitoring pages you: the public web host's inbound packet rate just jumped to ~14,000 pkt/s and the site is timing out for real users. You are on call. Work the incident in your head, phase by phase."
          },
          {
            title: "Detect & confirm the target",
            body: "Decide how you confirm this is a flood and that it is aimed at your host. Which single fact tells you the traffic is really hitting you, and where do you read it?"
          },
          {
            title: "Identify the source",
            body: "Decide how you find the one attacking source IP — from the attack monitor, the active-endpoints table, or a short packet capture. Name the evidence you would trust."
          },
          {
            title: "Block, verify & clean up",
            body: "Decide the exact action you take to stop it, how you prove it worked (what number changes, and to what), and what you remove afterward so no stale rule is left behind."
          }
        ],
        gate: {
          title: "Submit Your Timeline",
          prompt: "Write your incident timeline through all six phases: detect → confirm target → identify source → block → verify → clean up. A few short lines is enough.",
          minChars: 80,
          success: "Logged — that is a complete single-source DoS response. Mark the lab complete below.",
          hint: "Follow the 6-step playbook from the Operations lesson: one line per phase, ideally with a timestamp."
        }
      },
      {
        id: "m5-exam",
        type: "exam",
        title: "Final Exam",
        duration: "10 min",
        passPct: 70,
        questions: [
          {
            q: "The core objective of any denial-of-service attack is to…",
            options: [
              { id: "a", label: "Exfiltrate sensitive data" },
              { id: "b", label: "Deny availability to legitimate users" },
              { id: "c", label: "Escalate privileges on the host" }
            ],
            correct: "b"
          },
          {
            q: "A UDP flood is classed primarily as which type of attack?",
            options: [
              { id: "a", label: "Volumetric / protocol flood" },
              { id: "b", label: "Application-layer injection" },
              { id: "c", label: "Credential stuffing" }
            ],
            correct: "a"
          },
          {
            q: "Before blocking, which address tells you the flood is aimed at your host?",
            options: [
              { id: "a", label: "The attacker (source) IP" },
              { id: "b", label: "The target (victim) IP" },
              { id: "c", label: "The DNS server IP" }
            ],
            correct: "b"
          },
          {
            q: "Which address does your firewall rule actually block?",
            options: [
              { id: "a", label: "The attacker (source) IP" },
              { id: "b", label: "The target (victim) IP" },
              { id: "c", label: "The gateway IP" }
            ],
            correct: "a"
          },
          {
            q: "On Windows, the modern cmdlet to create the inbound block rule is…",
            options: [
              { id: "a", label: "New-NetFirewallRule" },
              { id: "b", label: "Set-ExecutionPolicy" },
              { id: "c", label: "Get-NetTCPConnection" }
            ],
            correct: "a"
          },
          {
            q: "Which parameter makes the rule a block (not allow)?",
            options: [
              { id: "a", label: "-Action Block" },
              { id: "b", label: "-Direction Inbound" },
              { id: "c", label: "-DisplayName" }
            ],
            correct: "a"
          },
          {
            q: "Why must the rule be created from an elevated session?",
            options: [
              { id: "a", label: "Firewall configuration is a protected system setting" },
              { id: "b", label: "Non-admins cannot open PowerShell" },
              { id: "c", label: "It runs faster as admin" }
            ],
            correct: "a"
          },
          {
            q: "After a successful block, what confirms mitigation?",
            options: [
              { id: "a", label: "The inbound packet rate drops to near zero" },
              { id: "b", label: "The host reboots" },
              { id: "c", label: "The attacker sends an apology" }
            ],
            correct: "a"
          },
          {
            q: "Why is one host firewall rule insufficient against a true DDoS?",
            options: [
              { id: "a", label: "There is no single source IP, and volume can exceed your link" },
              { id: "b", label: "Windows rules only last 60 seconds" },
              { id: "c", label: "DDoS cannot be filtered at all" }
            ],
            correct: "a"
          },
          {
            q: "Which is a correct escalation when the attack is distributed?",
            options: [
              { id: "a", label: "Upstream rate limiting and provider scrubbing" },
              { id: "b", label: "Turning the firewall off" },
              { id: "c", label: "Unplugging the monitor" }
            ],
            correct: "a"
          }
        ]
      },
      {
        id: "m5-certificate",
        type: "certificate",
        title: "Your Certificate",
        duration: "1 min"
      }
    ]
  }
];

// Flat ordered list of every lesson, with its module attached — used by the
// player for prev/next navigation and progress.
export const LESSONS = MODULES.flatMap((m) =>
  m.lessons.map((l) => ({ ...l, moduleId: m.id, moduleCode: m.code, moduleTitle: m.title }))
);

export const LESSON_BY_ID = Object.fromEntries(LESSONS.map((l) => [l.id, l]));

export const FIRST_LESSON_ID = LESSONS[0].id;

export function lessonIndex(id) {
  return LESSONS.findIndex((l) => l.id === id);
}
