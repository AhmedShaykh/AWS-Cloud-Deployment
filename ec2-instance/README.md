# AWS EC2 First Deployment (Ubuntu + Nginx)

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

## Step 11: Terminate everything

Do these in order.

**1. Delete the lifecycle policy**
EC2 -> Elastic Block Store -> Lifecycle Manager -> select the policy -> **Actions -> Delete policy** -> confirm. Do this first so it stops creating new snapshots.

**2. Terminate the instances**
EC2 -> Instances -> select `ec2-server-2` and `ec2-instance-1` -> **Instance state -> Terminate (delete) instance** -> confirm. Wait until both show **Terminated**.

**3. Delete the extra volume**
EC2 -> Elastic Block Store -> Volumes -> select `ec2-vol-2` -> **Actions -> Delete volume** -> confirm. (Root volumes are deleted automatically with the instance, the extra volume stays as **Available** until you delete it.)

**4. Deregister the AMI**
EC2 -> Images -> AMIs -> select `ec2-instance-2` -> **Actions -> Deregister AMI** -> confirm.

**5. Delete the snapshots**
EC2 -> Elastic Block Store -> Snapshots -> select the snapshot created for the AMI and any snapshots created by the lifecycle policy -> **Actions -> Delete snapshot** -> confirm.

**6. Optional**
- Security Groups: delete `launch-wizard-1`.
- Key Pairs: delete `ec2-key` if you no longer need it.