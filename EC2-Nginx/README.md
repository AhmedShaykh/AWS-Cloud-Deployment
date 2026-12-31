# AWS EC2 First Deployment With (Ubuntu + Nginx)

Region: `ap-southeast-2` (Sydney) | OS: Ubuntu Server 26.04 LTS | Instance: `t3.micro`

---

## Step 1: Launch the instance

**EC2 -> Instances -> Launch an instance**

- Name: `ec2-instance-1`
- AMI: Ubuntu Server 26.04 LTS (free tier eligible), default username `ubuntu`
- Instance type: `t3.micro`
- Key pair: create or select one (here: `ec2-key`). Keep the `.pem` file safe.
- Network: default VPC, auto-assign public IP **Enable**
- Security group: create new, allow **SSH (22)** and **HTTP (80)**
- Storage: 8 GiB gp3, File systems: None

SSH from `0.0.0.0/0` is fine for a demo. For real use, change it to **My IP**.

### User data (optional) - `userData.sh`

Open **Advanced details**, scroll to **User data - optional** and paste the script below. It is optional and changes from case to case. Here it installs Nginx on first boot.

```bash
#!/bin/bash

# Update System Packages
sudo apt-get update -y

# Upgrade Existing Packages
sudo apt-get upgrade -y

# Install Nginx
sudo apt-get install nginx -y

# Start Nginx Service
sudo systemctl start nginx

# Enable Nginx To Start On Boot
sudo systemctl enable nginx

# Check Nginx Status
sudo systemctl status nginx --no-pager

# Log Completion
echo "User data script completed successfully at $(date)" | sudo tee /var/log/userdata.log
```

Click **Launch instance**.

---

## Step 2: Check the instance

EC2 -> Instances. Wait for **Running** and **3/3 checks passed**. User data needs 1-2 more minutes to finish.

---

## Step 3: Connect

Select the instance and click **Connect**.

**Option A: Browser (EC2 Instance Connect)**
Connect -> In web browser -> EC2 Instance Connect -> username `ubuntu` -> **Connect**.
(The port 22 warning is only a warning, you can still connect.)

**Option B: SSH client**
```
chmod 400 "ec2-key.pem"
ssh -i "ec2-key.pem" ubuntu@<PUBLIC_DNS>
```
Example Public DNS: `ec2-16-178-70-161.ap-southeast-2.compute.amazonaws.com`. It changes if you stop and start the instance.

---

## Step 4: Verify Nginx

Open `http://<PUBLIC_IPV4_ADDRESS>` in the browser (use `http`, not `https`). You should see **Welcome to nginx!**

---

## Step 5: Edit & Delete the web app

Nginx serves files from `/var/www/html`. All commands in one place:

```
cd /var/www/html              # go to the web folder
ls                            # list files (index.nginx-debian.html)

sudo nano index.nginx-debian.html   # edit the page
sudo nano style.css                 # create/edit CSS
sudo nano script.js                 # create/edit JavaScript
sudo rm filename                    # delete a file
sudo rm -r foldername               # delete a folder and its contents
sudo rm -f filename                 # force delete a file
```

Change the file name to create or edit any other file. In nano: `Ctrl + O`, `Enter` to save, `Ctrl + X` to exit.

Link the files inside `index.nginx-debian.html`:
```html
<link rel="stylesheet" href="style.css">
<script src="script.js"></script>
```

### Permission denied

Files are owned by root, so clearing a file with `> style.css` gives `Permission denied`. Give access first:

```
sudo chmod -R 777 style.css          # one file
sudo chmod -R 777 /var/www/html      # whole folder
```

Now you can clear and edit it:
```
> style.css                   # empty the file
sudo nano style.css           # edit it
```

`777` gives everyone full access, so use it for demos only.

---

## Step 6: Edit security group rules

EC2 -> Security Groups -> select `launch-wizard-1` -> **Actions -> Edit inbound rules**.

- SSH, port 22
- HTTP, port 80
- Use **Add rule** for more ports, **Delete** to remove one, then **Save rules**.

---

## Step 7: Change the instance type (bigger or smaller)

1. Select the instance -> **Instance state -> Stop instance**. Wait until it shows **Stopped**.
2. **Actions -> Instance settings -> Change instance type**.
3. Pick the **New instance type** and save.
4. **Instance state -> Start instance**.

After a stop and start the Public IP and Public DNS change. Copy the new one from the instance details before connecting again.

---

## Step 8: Create an image (AMI) of the instance

An AMI is a full copy of the instance (OS, Nginx, your web files). Use it to make duplicates.

1. Select the instance -> **Actions -> Image and templates -> Create image**.
2. Image name: `ec2-instance-2`. Description is optional.
3. **Reboot instance** is ticked by default, so the instance restarts while the image is taken.
4. Volume: EBS, `/dev/sda1`, 8 GiB, Delete on termination enabled.
5. Tags are optional. Click **Create image**.
6. Check it in **EC2 -> Images -> AMIs** (ID like `ami-02bb4b69ea2e970f0`). Wait until it is available.

---

## Step 9: Launch a copy from the AMI

1. **EC2 -> Instances -> Launch instances**.
2. Name: `ec2-server-2`.
3. Application and OS Images: open the **My AMIs** tab and select `ec2-instance-2`.
4. Instance type: `t3.micro`.
5. Key pair: `ec2-key`.
6. Network settings: **Select existing security group** -> `launch-wizard-1`.
7. Storage: 8 GiB gp3. For a bigger disk, type a larger size here (it can only grow, not shrink).
8. No User data is needed, the copy already has Nginx and your files.
9. Click **Launch instance**.

Wait for **Running** and **3/3 checks passed**, then open `http://<NEW_PUBLIC_IP>` and connect as before. The console may show username `root`, but still use `ubuntu`.

---

## Step 10: Add a volume (Elastic Block Store)

EBS volumes are disks for your instance. Here we check the root volume, create an extra volume, attach it, resize the root volume and set up automatic backups.

### 10.1 Check the existing volume

EC2 -> Instances -> select `ec2-instance-1` -> **Storage** tab -> **Block devices**.

- Root device: `/dev/sda1`, EBS, 8 GiB
- Volume ID: `vol-0ce03929ad3e704dd` (name it `ec2-volume`)

EC2 -> **Elastic Block Store -> Volumes** shows it as gp3, 8 GiB, IOPS 3000, Throughput 125.

To name a volume, click the pencil icon in the **Name** column and save.

### 10.2 Create a new volume

EC2 -> Elastic Block Store -> Volumes -> **Create volume**.

- Volume type: General Purpose SSD (**gp3**)
- Size: `2` GiB
- IOPS: `3000`, Throughput: `125` MiB/s (defaults)
- Availability Zone: `ap-southeast-2b` (must be the same AZ as the instance)
- Snapshot ID: **Don't create volume from a snapshot**
- Multi-AZ configuration and TRIM: leave unticked
- Click **Create volume**

Then name it `ec2-vol-2`. Volume state shows **Available** (not attached yet).

### 10.3 Attach the volume

1. Select `ec2-vol-2` -> **Actions -> Attach volume**.
2. Instance: `ec2-instance-1` (only instances in the same AZ are listed).
3. Device name: `/dev/sdf` (`/dev/sda1` is the root volume, `/dev/sd[f-p]` is for data volumes).
4. Click **Attach volume**.

Newer Linux kernels may show the device as `/dev/xvdf` inside the server, even if it says `/dev/sdf` here.

Check it: EC2 -> Instances -> `ec2-instance-1` -> **Storage -> Block devices**. You should see both volumes **In-use** and **Attached**:

- `/dev/sda1`, 8 GiB (root)
- `/dev/sdf`, 2 GiB (new)

### 10.4 Modify (resize) a volume

1. EC2 -> Volumes -> select `ec2-volume` -> **Actions -> Modify volume**.
2. Size: change `8` to `10` GiB. IOPS and Throughput stay the same.
3. Click **Modify**.

A volume can only grow, not shrink. While attached, **Attach volume** is greyed out and **Detach volume** is available.

### 10.5 Automatic backups (Data Lifecycle Manager)

EC2 -> Elastic Block Store -> **Lifecycle Manager** -> **Create lifecycle policy**.

**Select policy type**

- Create custom or default policy: **Custom policy**
- Policy type: **EBS snapshot policy**
- Click **Next step**

**Step 1: Specify settings**

- Target resource types: **Volume**
- Target resource tags: key `Name`, value `ec2-vol-2` -> **Add** (the policy backs up every volume with this tag)
- Policy description: `my server backup`
- IAM role: **Default role** (`AWSDataLifecycleManagerDefaultRole`, created automatically if missing)
- Tags: optional, none
- Policy status: **Enabled**
- Click **Next**

**Step 2: Configure schedule 1**

- Schedule name: `Schedule 1`
- Frequency: **Daily**, Every: **24 hours**
- Starting at: `09:00` (UTC)
- Retention type: **Count**, Keep: `7` snapshots in standard tier
- Advanced settings (Tagging, Snapshot archiving, Fast snapshot restore, Cross-Region copy, Cross-account sharing) are optional, leave them as they are
- Click **Review policy**

**Step 3: Review and create**

Check the policy details and schedule, then click **Create policy**.

You will see **Successfully created lifecycle policy** with a policy ID like `policy-0b4e4d0212bfd0916`, and the policy state is **Enabled**. Snapshots appear in **Elastic Block Store -> Snapshots** after the schedule runs.

---

## Step 11: Elastic Load Balancer

A load balancer sends visitors to more than one server. If one server stops, the visitors are sent to the other one, so the site stays up. Here we launch 2 new instances and put an Application Load Balancer (ALB) in front of them.

**What we build in this step**

```
Browser
   |
   v
Load balancer  ec2-load-bal      (security group: load-balancer-sg, HTTP 80 from anywhere)
   |
   v
Target group   ec2-instances     (health check on port 80)
   |
   +--> ec2-instance-1           (launch-wizard-1, HTTP 80 only from load-balancer-sg)
   +--> ec2-instance-2           (launch-wizard-1, HTTP 80 only from load-balancer-sg)
```

**Order of work**

1. Launch 2 instances with `userScript.sh`
2. Create the load balancer and its security group
3. Create the target group and register the 2 instances
4. Attach the target group to the listener and create the load balancer
5. Test it, stop one instance to see failover
6. Lock the instances so only the load balancer can reach them

### 11.1 Launch 2 instances with a new user data script

EC2 -> Instances -> **Launch instances**.

- Name: `ec2-instance-1` (both instances get the same name at launch, after that rename the second one to `ec2-instance-2` with the pencil icon in the **Name** column)
- AMI: Ubuntu Server 26.04 LTS, Instance type: `t3.micro`
- Key pair: `ec2-key`
- Security group: `launch-wizard-1` (allow SSH 22 and HTTP 80)
- Storage: 8 GiB
- Advanced details -> **User data**: paste `userScript.sh` below
- Right side **Summary** -> **Number of instances**: `2`
- Click **Launch instance**

### User data - `userScript.sh`

This script installs Nginx and makes a page that shows the private IP of the server. Refresh the page later and the IP changes, so you know the load balancer is working. It also makes `health.html` (content `OK`) for health checks.

```bash
#!/bin/bash

# Update package list
apt-get update -y

# Install Nginx
apt-get install -y nginx

# Get instance metadata (private IP)
INSTANCE_IP=$(hostname -I | awk '{print $1}')

# Create custom HTML page
cat > /var/www/html/index.html <<EOF
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AWS EBS - Instance $INSTANCE_IP</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
            background: #000;
            color: #ededed;
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: center;
        }

        .container {
            background: #0a0a0a;
            border: 1px solid #262626;
            border-radius: 12px;
            padding: 50px;
            text-align: center;
            max-width: 600px;
            width: 90%;
        }

        h1 {
            color: #ededed;
            font-size: 2.5em;
            margin-bottom: 20px;
        }

        .info-box {
            background: #111;
            border: 1px solid #262626;
            padding: 20px;
            margin: 20px 0;
            border-radius: 8px;
        }

        .label {
            color: #a1a1a1;
            font-size: 0.9em;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-bottom: 10px;
            font-weight: 600;
        }

        .value {
            color: #ededed;
            font-size: 1.5em;
            font-weight: bold;
            word-break: break-all;
        }

        .badge {
            display: inline-block;
            background: #ededed;
            color: #000;
            padding: 10px 20px;
            border-radius: 6px;
            margin-top: 20px;
            font-size: 1em;
            font-weight: 600;
        }

        .footer {
            margin-top: 30px;
            color: #a1a1a1;
            font-size: 0.9em;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>AWS Elastic Block Store</h1>

        <div class="badge">Load Balancer Test Server</div>

        <div class="info-box">
            <div class="label">Instance IP Address</div>
            <div class="value">$INSTANCE_IP</div>
        </div>

        <div class="footer">
            <p>Nginx is Running Successfully</p>
            <p>Refresh to Verify Load Balancing</p>
        </div>
    </div>
</body>
</html>
EOF

# Restart Nginx to ensure it's running
systemctl restart nginx
systemctl enable nginx

# Create a simple status file for health checks
echo "OK" > /var/www/html/health.html
```

User data runs as root, so `sudo` is not needed here.

### 11.2 Check the 2 instances

EC2 -> Instances. Both instances should show **Running**. Wait for **3/3 checks passed**. Both are in `ap-southeast-2b`, names `ec2-instance-1` and `ec2-instance-2`.

### 11.3 Create the load balancer

EC2 -> **Load Balancing -> Load Balancers** -> **Create load balancer**.

(Or click **Compare load balancer types** to see all types.)

- Load balancer type: **Application Load Balancer** -> **Create**

**Basic configuration**

- Load balancer name: `ec2-load-bal`
- Scheme: **Internet-facing**
- Load balancer IP address type: **IPv4**

The name and scheme cannot be changed after creation.

**Network mapping**

- VPC: default VPC (`172.31.0.0/16`)
- Availability Zones and subnets: select at least two. Here all three are ticked, with one subnet each:
  - `ap-southeast-2a`
  - `ap-southeast-2b`
  - `ap-southeast-2c`

### 11.4 Create a security group for the load balancer

In **Security groups**, click **Create security group** (it opens a new tab).

**Basic details**

- Security group name: `load-balancer-sg`
- Description: `Allow Http traffic from anywhere`
- VPC: default VPC

**Inbound rules**

- Type: **HTTP**, Protocol: TCP, Port: `80`
- Source type: **Anywhere-IPv4** (`0.0.0.0/0`)

**Outbound rules**

- Leave the default: All traffic, `0.0.0.0/0`

Click **Create security group**. Check it in **EC2 -> Security Groups**: `load-balancer-sg`, 1 inbound rule and 1 outbound rule.

Go back to the load balancer tab, click the refresh icon next to **Security groups** and select `load-balancer-sg` (`sg-0da48bc726a7a80ee`, Inbound rule (1), Outbound rule (1)). If no security group is selected, AWS puts the VPC default one, so always select it.

### 11.5 Listener and default action

**Listeners and routing**

- Listener: Protocol **HTTP**, Port `80`
- Default action -> Routing action: **Forward to target groups**
- Target group: still empty, click **create target group** (it opens a new tab)
- Weight `1` (100%), stickiness: leave unticked, listener tags: optional

### 11.6 Create the target group

A target group is the list of servers the load balancer sends traffic to.

**Step 1: Create target group**

- Target type: **Instances**
- Target group name: `ec2-instances`
- Protocol: **HTTP**, Port: `80`
- IP address type: **IPv4**
- VPC: default VPC (`172.31.0.0/16`)
- Protocol version: **HTTP1**

These settings cannot be changed after the target group is created.

**Health checks**

- Health check protocol: **HTTP**
- Health check path: `/` (default)
- Health check port: **Traffic port**
- Healthy threshold: `5`
- Unhealthy threshold: `2`
- Timeout: `5` seconds
- Interval: `30` seconds
- Success codes: `200`

All defaults are kept. The `health.html` file from `userScript.sh` can also be used as the health check path instead of `/`.

**Target optimizer and others**

- Target optimizer: **Off - Default**
- Attributes and Tags: leave as they are
- Click **Next**

**Step 2: Register targets**

1. In **Available instances** select both `ec2-instance-1` and `ec2-instance-2`.
2. Ports for the selected instances: `80`.
3. Click **Include as pending below**.
4. **Review targets** shows **Targets (2)**, port `80`, both **Running** in `ap-southeast-2b`.
5. Click **Next**.

**Step 3: Review and create**

Check the target group details, health check details and the 2 targets, then click **Create target group**.

When it is created, close this tab and go back to the load balancer tab.

### 11.7 Attach the target group and create the load balancer

On the load balancer tab, in **Default action -> Forward to target group**:

1. Click the refresh icon next to **Target group**.
2. Select `ec2-instances` (shows `HTTP`, Target type: Instance, IPv4, Target stickiness: Off).
3. Weight: `1` (Percent `100%`).
4. Target group stickiness: leave unticked.
5. Listener tags: optional, none.
6. **Add listener** is only for extra ports (like 443). We do not need it.
7. Scroll down, check the **Summary**, then click **Create load balancer**.

The default action means: every request that reaches the listener on port 80 is forwarded to `ec2-instances`.

### 11.8 Check the load balancer

EC2 -> Load Balancing -> Load Balancers -> select `ec2-load-bal`.

- State: **Provisioning**, then **Active**. Wait until it is **Active**.
- Type: application, Scheme: Internet-facing, IP address type: IPv4
- VPC: default VPC, Availability Zones: 3 (2a, 2b, 2c)
- Security group: `load-balancer-sg`
- **DNS name**: copy it from the **Details** tab (the load balancer is opened with this name, not with an instance IP)

Other tabs: **Listeners and rules**, **Network mapping**, **Resource map**, **Security**, **Monitoring**, **Attributes**, **Tags**.

### 11.9 Check target health

Open the **Resource map** tab of the load balancer. It shows the full path:

- Listeners (1): `HTTP:80`
- Rules (1): Priority `default` -> **Forward to target group**
- Target groups (1): `ec2-instances`, 2 targets
- Targets (2): both instances, Port `80`

Wait until both targets show **Healthy** (the counter under the target group shows `2` green). This takes a few minutes, because the target group needs 5 good health checks, one every 30 seconds.

Initial or **Unhealthy** means the instance is still booting, the user data script is not finished, or port 80 is blocked by the security group.

### 11.10 Test the load balancer

1. Copy the **DNS name** of `ec2-load-bal`.
2. Open `http://<LOAD_BALANCER_DNS_NAME>` in the browser (use `http`, not `https`).
3. You see the **AWS Elastic Block Store** page with **Load Balancer Test Server** and the **Instance IP Address**.
4. Refresh the page a few times. The IP changes between the 2 private IPs, so traffic goes to both servers.

If the IP does not change, try a private window, or refresh again. The load balancer can keep a browser on one server for a short time.

### 11.11 Test failover (stop one instance)

1. EC2 -> Instances -> select `ec2-instance-2` -> **Instance state -> Stop instance**.
2. Open the **Resource map** of the load balancer and click refresh:
   - `ec2-instance-1`: **Healthy**
   - `ec2-instance-2`: **Unused: Target is in the stopped state**
3. Refresh the site. It still works, and all requests go to `ec2-instance-1`.
4. Start the stopped instance: **Instance state -> Start instance**. Wait for **Running** and **3/3 checks passed**.
5. After a few minutes, the resource map shows **2 Healthy** again.

The Public IP and Public DNS of an instance change after stop and start (see Step 7). This does not matter here, because users use the load balancer DNS name.

### 11.12 Lock the instances (only the load balancer can reach them)

Right now the instances accept HTTP from anywhere, so people can skip the load balancer and open an instance IP directly. Change the rule so only the load balancer can reach port 80.

1. EC2 -> Security Groups -> select `launch-wizard-1` -> **Actions -> Edit inbound rules**.
2. Keep the **SSH**, port 22 rule (Source `0.0.0.0/0`) as it is, so you can still connect.
3. On the **HTTP**, port 80 rule, remove `0.0.0.0/0` from **Source**.
4. In the **Source** box type `load`, and select **load-balancer-sg** (`sg-0da48bc726a7a80ee`) from the **Security Groups** list.
5. Click **Preview changes** (optional), then **Save rules**.

You will see **Inbound security group rules successfully modified on security group launch-wizard-1**.

Check it: select `load-balancer-sg` -> **Inbound rules (1)**: HTTP, TCP, port 80, from `0.0.0.0/0`.

Now:

- `http://<LOAD_BALANCER_DNS_NAME>` works.
- `http://<INSTANCE_PUBLIC_IP>` no longer opens (it times out).

SSH from `0.0.0.0/0` is fine for a demo. For real use, change it to **My IP**.

**Summary of this step**

- Instances: `ec2-instance-1`, `ec2-instance-2` (`t3.micro`, `ap-southeast-2b`, `launch-wizard-1`)
- Load balancer: `ec2-load-bal` (Application, Internet-facing, IPv4, 3 AZs, `load-balancer-sg`)
- Listener: HTTP:80 -> forward to `ec2-instances`
- Target group: `ec2-instances` (Instance, HTTP:80, 2 targets, health check `/`)
- Security: instances accept HTTP only from `load-balancer-sg`

---

## Step 12: Launch template

A launch template saves the instance settings (AMI, instance type, security group, storage) so Auto Scaling can launch the same server again and again. Here we make it from a running instance.

### 12.1 Create the template from an instance

1. EC2 -> Instances -> select `ec2-instance-2`.
2. **Actions -> Image and templates -> Create template from instance**.

### 12.2 Name and description

- Launch template name: `ec2-template`
- Template version description: `A prod version`
- Auto Scaling guidance: leave unticked
- Template tags: optional, none

### 12.3 Check the summary and create

The settings are copied from the instance. Check the **Summary** on the right:

- Software Image (AMI): Canonical, Ubuntu, 26.04 (`ami-051e7e5ff9c53105f`)
- Instance type: `t3.micro`
- Firewall (security group): `launch-wizard-1`
- Storage (volumes): 1 volume, 8 GiB

Click **Create launch template**.

### 12.4 Check the template

EC2 -> Instances -> **Launch Templates**. You should see `ec2-template` (ID `lt-0dc40983506a9805b`), Default version `1`, Latest version `1`.

---

## Step 13: Auto Scaling group

An Auto Scaling group (ASG) launches and replaces instances for you, using the launch template. Here it is connected to the load balancer from Step 11, so new instances join `ec2-instances` automatically.

EC2 -> Auto Scaling -> **Auto Scaling Groups** -> **Create Auto Scaling group**.

### Step 1: Choose launch template

- Auto Scaling group name: `ec2-asg`
- Launch template: `ec2-template`
- Version: **Default (1)** (description `A prod version`, instance type `t3.micro`)
- Click **Next**

### Step 2: Choose instance launch options

**Instance type requirements**

- Keep the instance type from the launch template (`t3.micro`). Do not override.

**Network**

- VPC: default VPC (`172.31.0.0/16`)
- Availability Zones and subnets: select the default subnet in `ap-southeast-2b` (`subnet-080f60f64b010dd47`, `172.31.32.0/20`). For real use, add more zones for better availability.
- Availability Zone distribution: **Balanced best effort**

**Additional capacity settings**

- Capacity Reservation preference: **Default**
- Click **Next**

### Step 3: Integrate with other services (optional)

**Load balancing**

- Select Load balancing options: **Attach to an existing load balancer**
- Select the load balancers to attach: **Choose from your load balancer target groups**
- Existing load balancer target groups: select `ec2-instances | HTTP` (Application Load Balancer: `ec2-load-bal`)

**VPC Lattice integration options**

- **No VPC Lattice service**

**Application Recovery Controller (ARC) zonal shift**

- **Enable zonal shift**: leave unticked

**Health checks**

- EC2 health checks: always enabled
- Additional health check types: leave all unticked (ELB, VPC Lattice, EBS). For real use, tick **Turn on Elastic Load Balancing health checks** (recommended).
- Health check grace period: `300` seconds
- Click **Next**

### Step 4: Configure group size and scaling (optional)

**Group size**

- Desired capacity type: **Units (number of instances)**
- Desired capacity: `1`

**Scaling**

- Min desired capacity: `1`
- Max desired capacity: `4`
- Automatic scaling: **No scaling policies** (the group stays at its size, no automatic resize)

**Instance maintenance policy**

- Replacement behavior: **No policy**

**Additional settings**

- Enable instance scale-in protection: unticked
- Enable group metrics collection within CloudWatch: unticked
- Enable default instance warmup: unticked
- Auto Scaling group deletion protection: **None (default)**
- Placement group: **None**
- Click **Next**

### Step 5: Add notifications (optional)

No notifications. Click **Next**.

### Step 6: Add tags (optional)

No tags. Click **Next**.

### Step 7: Review

Check every part, use **Edit** to go back to a step if needed:

- Group details: `ec2-asg`, launch template `ec2-template` (Default, `A prod version`)
- Network: default VPC, `ap-southeast-2b`, Balanced best effort
- Load balancing: `ec2-load-bal` (Application/HTTP), target group `ec2-instances`
- Health check type: EC2, grace period 300 seconds
- Group size: desired `1`, min `1`, max `4`, no target tracking policy
- Notifications: none, Tags: 0

Click **Create Auto Scaling group**.

### 13.1 Check the new instance

EC2 -> Instances. The group launches 1 new instance (desired capacity is 1). Now there are 3 instances: `ec2-instance-1`, `ec2-instance-2` and the new one (here `ec2-instance-asg`). All are `t3.micro` in `ap-southeast-2b`. Wait for **Running** and **3/3 checks passed** (it shows **Initializing** at first).

### 13.2 Check the load balancer

EC2 -> Load Balancing -> Load Balancers -> select `ec2-load-bal` -> **Resource map** tab.

- Listeners (1): `HTTP:80` -> Rules (1): **Forward to target group**
- Target groups (1): `ec2-instances`, **3 targets**
- Targets (3): `ec2-instance-1`, `ec2-instance-2` and the new ASG instance, Port `80`

Wait until all 3 show **Healthy**. The ASG instance was added to the target group by itself, you did not register it by hand.

---

## Step 14: Terminate everything

Do these in order. If you already deleted something, skip that line.

**What we created in this guide**

- Auto Scaling group `ec2-asg` and launch template `ec2-template`
- Load balancer `ec2-load-bal` and target group `ec2-instances`
- Lifecycle policy (snapshot backups)
- Instances (`ec2-instance-1`, `ec2-instance-2`, `ec2-server-2` and the one made by the Auto Scaling group), the extra volume `ec2-vol-2`, the AMI `ec2-instance-2` and its snapshots
- Security groups `load-balancer-sg` and `launch-wizard-1`, key pair `ec2-key`

**1. Delete the Auto Scaling group**
EC2 -> Auto Scaling -> Auto Scaling Groups -> select `ec2-asg` -> **Delete** -> type `delete` to confirm. Do this first. If you terminate its instance while the group exists, the group launches a new one. Deleting the group also terminates the instance it created. Wait until that instance shows **Terminated** in EC2 -> Instances.

**2. Delete the launch template**
EC2 -> Instances -> **Launch Templates** -> select `ec2-template` -> **Actions -> Delete template** -> confirm. It can be deleted any time after the Auto Scaling group is gone.

**3. Delete the load balancer**
EC2 -> Load Balancing -> Load Balancers -> select `ec2-load-bal` -> **Actions -> Delete load balancer** -> confirm. A load balancer keeps costing money while it exists.

**4. Delete the target group**
EC2 -> Load Balancing -> Target Groups -> select `ec2-instances` -> **Actions -> Delete** -> confirm. A target group can only be deleted after the load balancer that uses it is gone.

**5. Delete the lifecycle policy**
EC2 -> Elastic Block Store -> Lifecycle Manager -> select the policy -> **Actions -> Delete policy** -> confirm. Do this so it stops creating new snapshots.

**6. Terminate the instances**
EC2 -> Instances -> select all instances of this guide (`ec2-instance-1`, `ec2-instance-2`, `ec2-server-2`, and `ec2-instance-asg` if it is still listed) -> **Instance state -> Terminate (delete) instance** -> confirm. Wait until all show **Terminated**.

**7. Delete the extra volume**
EC2 -> Elastic Block Store -> Volumes -> select `ec2-vol-2` -> **Actions -> Delete volume** -> confirm. (Root volumes are deleted automatically with the instance, the extra volume stays as **Available** until you delete it.)

**8. Deregister the AMI**
EC2 -> Images -> AMIs -> select the AMI `ec2-instance-2` (made in Step 8, it only has the same name as an instance) -> **Actions -> Deregister AMI** -> confirm.

**9. Delete the snapshots**
EC2 -> Elastic Block Store -> Snapshots -> select the snapshot created for the AMI and any snapshots created by the lifecycle policy -> **Actions -> Delete snapshot** -> confirm.

**10. Delete the security groups**
EC2 -> Network & Security -> Security Groups. Delete in this order:

1. `launch-wizard-1` (its HTTP rule uses `load-balancer-sg`)
2. `load-balancer-sg`

**Actions -> Delete security groups** -> confirm. A security group cannot be deleted while an instance or load balancer uses it, or while another group's rule points to it, so keep this order. Never delete the `default` group.

**11. Optional**
- Key Pairs: delete `ec2-key` if you no longer need it. This only removes it from AWS, the `ec2-key.pem` file stays on your computer, delete it yourself.

**12. Final check**

Make sure nothing is left that can cost money:

- Auto Scaling Groups: none
- Launch Templates: none
- Instances: all **Terminated** (they disappear from the list after a while)
- Volumes: none
- Snapshots and AMIs: none
- Load Balancers and Target Groups: none
- Lifecycle Manager: no policy
- Security Groups: only `default` is left
- Elastic IPs: none