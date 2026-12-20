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

### User data (optional)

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

## Step 5: Edit the web app

Nginx serves files from `/var/www/html`. All commands in one place:

```
cd /var/www/html              # go to the web folder
ls                            # list files (index.nginx-debian.html)

sudo nano index.nginx-debian.html   # edit the page
sudo nano style.css                 # create/edit CSS
sudo nano script.js                 # create/edit JavaScript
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

## Step 10: Terminate everything

Do these in order.

**1. Terminate the instances**
EC2 -> Instances -> select `ec2-server-2` and `ec2-instance-1` -> **Instance state -> Terminate (delete) instance** -> confirm. Wait until both show **Terminated**.

**2. Deregister the AMI**
EC2 -> Images -> AMIs -> select `ec2-instance-2` -> **Actions -> Deregister AMI** -> confirm.

**3. Delete the snapshot**
EC2 -> Elastic Block Store -> Snapshots -> select the snapshot created for the AMI -> **Actions -> Delete snapshot** -> confirm.

**4. Optional**
- Security Groups: delete `launch-wizard-1`.
- Key Pairs: delete `ec2-key` if you no longer need it.