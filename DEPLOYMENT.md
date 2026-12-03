# BusinessPulse AI – AWS Deployment Guide

This guide walks you through deploying BusinessPulse AI to AWS using **AWS App Runner** (easiest) or **EC2** (more control).

---

## Prerequisites

- AWS Account with billing enabled
- AWS CLI installed and configured (`aws configure`)
- Docker installed locally
- Domain name (optional, recommended for production)

---

## Option 1: AWS App Runner (Recommended for Hackathons)

### Advantages
- Fully managed container service
- Auto-scaling and load balancing
- HTTPS enabled by default
- Simple pricing (~$5-10/month for small apps)

### Steps

#### 1. Build and Push Docker Image to ECR

```bash
# Navigate to project root
cd "/Users/rohitkumarsaha/Desktop/AWS HACKATHON"

# Authenticate Docker with ECR
aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin <ACCOUNT_ID>.dkr.ecr.us-east-1.amazonaws.com

# Create ECR repository
aws ecr create-repository --repository-name businesspulse-ai --region us-east-1

# Build the Docker image
docker build -t businesspulse-ai:latest .

# Tag the image
docker tag businesspulse-ai:latest <ACCOUNT_ID>.dkr.ecr.us-east-1.amazonaws.com/businesspulse-ai:latest

# Push to ECR
docker push <ACCOUNT_ID>.dkr.ecr.us-east-1.amazonaws.com/businesspulse-ai:latest
```

Replace `<ACCOUNT_ID>` with your AWS account ID.

#### 2. Create RDS PostgreSQL Database (Optional but Recommended)

```bash
# Create a PostgreSQL RDS instance (Free Tier eligible for 12 months)
aws rds create-db-instance \
  --db-instance-identifier businesspulse-db \
  --db-instance-class db.t3.micro \
  --engine postgres \
  --engine-version 15.3 \
  --master-username bpai \
  --master-user-password ChangeThisPassword123! \
  --allocated-storage 20 \
  --publicly-accessible \
  --backup-retention-period 7 \
  --region us-east-1

# Wait for the database to become available (5-10 minutes)
aws rds wait db-instance-available --db-instance-identifier businesspulse-db --region us-east-1

# Get the database endpoint
aws rds describe-db-instances --db-instance-identifier businesspulse-db --region us-east-1 --query 'DBInstances[0].Endpoint.Address' --output text
```

Note the endpoint URL (e.g., `businesspulse-db.xxxxx.us-east-1.rds.amazonaws.com`).

#### 3. Create App Runner Service

**Via AWS Console:**

1. Go to **AWS App Runner** in the AWS Console
2. Click **Create Service**
3. **Source**: Container registry → Amazon ECR
4. **Image**: Select `businesspulse-ai` repository and `latest` tag
5. **Deployment trigger**: Manual
6. **Service name**: `businesspulse-ai`
7. **Port**: `8000`
8. **Environment variables**:
   ```
   DATABASE_URL=postgresql://bpai:ChangeThisPassword123!@<RDS_ENDPOINT>:5432/businesspulse
   APP_SECRET_KEY=<generate-long-random-string>
   GEMINI_API_KEY=<your-gemini-api-key>
   GEMINI_MODEL=gemini-1.5-flash
   ADMIN_EMAIL=admin@yourdomain.com
   ADMIN_PASSWORD=ChangeMe123!
   ALLOWED_ORIGINS=https://*.awsapprunner.com,https://yourdomain.com
   ```
9. **Health check path**: `/api/health`
10. **Auto scaling**: Min 1, Max 3 instances
11. Click **Create & Deploy**

**Via AWS CLI:**

```bash
# Create apprunner.json configuration file (replace values)
cat > apprunner.json <<EOF
{
  "ServiceName": "businesspulse-ai",
  "SourceConfiguration": {
    "ImageRepository": {
      "ImageIdentifier": "<ACCOUNT_ID>.dkr.ecr.us-east-1.amazonaws.com/businesspulse-ai:latest",
      "ImageConfiguration": {
        "Port": "8000",
        "RuntimeEnvironmentVariables": {
          "DATABASE_URL": "postgresql://bpai:ChangeThisPassword123!@<RDS_ENDPOINT>:5432/businesspulse",
          "APP_SECRET_KEY": "<generate-long-random-string>",
          "GEMINI_API_KEY": "<your-gemini-api-key>",
          "GEMINI_MODEL": "gemini-1.5-flash",
          "ADMIN_EMAIL": "admin@yourdomain.com",
          "ADMIN_PASSWORD": "ChangeMe123!",
          "ALLOWED_ORIGINS": "https://*.awsapprunner.com,https://yourdomain.com"
        }
      },
      "ImageRepositoryType": "ECR"
    },
    "AutoDeploymentsEnabled": false
  },
  "InstanceConfiguration": {
    "Cpu": "1 vCPU",
    "Memory": "2 GB"
  },
  "HealthCheckConfiguration": {
    "Path": "/api/health"
  }
}
EOF

# Create the service
aws apprunner create-service --cli-input-json file://apprunner.json --region us-east-1
```

#### 4. Access Your Application

After deployment completes, App Runner provides a URL like:
```
https://xxxxxx.us-east-1.awsapprunner.com
```

Visit this URL to access BusinessPulse AI.

#### 5. Set Up Custom Domain (Optional)

1. In App Runner Console, go to **Custom domains**
2. Add your domain (e.g., `app.yourdomain.com`)
3. Create the DNS records shown (CNAME or ALIAS)
4. Wait for validation (5-30 minutes)
5. Update `ALLOWED_ORIGINS` to include your domain

---

## Option 2: AWS EC2 Deployment

### Advantages
- Full control over server and configuration
- Can install additional software
- Cheaper for sustained workloads

### Steps

#### 1. Launch an EC2 Instance

```bash
# Create a key pair for SSH access
aws ec2 create-key-pair --key-name businesspulse-key --query 'KeyMaterial' --output text > businesspulse-key.pem
chmod 400 businesspulse-key.pem

# Create a security group
aws ec2 create-security-group --group-name businesspulse-sg --description "BusinessPulse AI security group" --region us-east-1

# Get the security group ID
SG_ID=$(aws ec2 describe-security-groups --group-names businesspulse-sg --query 'SecurityGroups[0].GroupId' --output text --region us-east-1)

# Allow inbound traffic
aws ec2 authorize-security-group-ingress --group-id $SG_ID --protocol tcp --port 22 --cidr 0.0.0.0/0 --region us-east-1
aws ec2 authorize-security-group-ingress --group-id $SG_ID --protocol tcp --port 80 --cidr 0.0.0.0/0 --region us-east-1
aws ec2 authorize-security-group-ingress --group-id $SG_ID --protocol tcp --port 443 --cidr 0.0.0.0/0 --region us-east-1
aws ec2 authorize-security-group-ingress --group-id $SG_ID --protocol tcp --port 8000 --cidr 0.0.0.0/0 --region us-east-1

# Launch Ubuntu 22.04 instance (t2.medium recommended)
aws ec2 run-instances \
  --image-id ami-0c7217cdde317cfec \
  --count 1 \
  --instance-type t2.medium \
  --key-name businesspulse-key \
  --security-group-ids $SG_ID \
  --region us-east-1 \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=BusinessPulse-AI}]'
```

#### 2. SSH into the Instance

```bash
# Get the public IP
PUBLIC_IP=$(aws ec2 describe-instances --filters "Name=tag:Name,Values=BusinessPulse-AI" --query 'Reservations[0].Instances[0].PublicIpAddress' --output text --region us-east-1)

# SSH into the instance
ssh -i businesspulse-key.pem ubuntu@$PUBLIC_IP
```

#### 3. Install Docker and Docker Compose

```bash
# Update packages
sudo apt update && sudo apt upgrade -y

# Install Docker
sudo apt install -y docker.io docker-compose
sudo systemctl start docker
sudo systemctl enable docker
sudo usermod -aG docker ubuntu

# Log out and log back in for group changes to take effect
exit
ssh -i businesspulse-key.pem ubuntu@$PUBLIC_IP
```

#### 4. Deploy the Application

```bash
# Clone your repository
cd ~
git clone <your-repo-url> businesspulse-ai
cd businesspulse-ai

# Edit .env file
nano backend/.env
# Set:
# DATABASE_URL (use RDS endpoint or SQLite)
# APP_SECRET_KEY
# GEMINI_API_KEY
# ALLOWED_ORIGINS=http://<EC2_PUBLIC_IP>,https://yourdomain.com

# Start the application
docker-compose up -d

# Check logs
docker-compose logs -f
```

#### 5. Set Up Nginx Reverse Proxy (Optional but Recommended)

```bash
# Install Nginx
sudo apt install -y nginx

# Create Nginx configuration
sudo nano /etc/nginx/sites-available/businesspulse

# Paste:
server {
    listen 80;
    server_name <EC2_PUBLIC_IP_OR_DOMAIN>;

    location / {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}

# Enable the site
sudo ln -s /etc/nginx/sites-available/businesspulse /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

#### 6. Set Up HTTPS with Let's Encrypt (Optional)

```bash
# Install Certbot
sudo apt install -y certbot python3-certbot-nginx

# Get SSL certificate
sudo certbot --nginx -d yourdomain.com

# Certbot will auto-configure Nginx for HTTPS
```

#### 7. Access Your Application

Visit:
- HTTP: `http://<EC2_PUBLIC_IP>` or `http://yourdomain.com`
- HTTPS: `https://yourdomain.com` (if SSL configured)

---

## Post-Deployment Checklist

### Security
- [ ] Change default admin password immediately
- [ ] Set strong `APP_SECRET_KEY`
- [ ] Secure RDS with security groups (restrict to App Runner or EC2 IP)
- [ ] Enable AWS CloudWatch logging
- [ ] Set up AWS Secrets Manager for API keys (advanced)

### Monitoring
- [ ] Set up CloudWatch alarms for CPU, memory, and errors
- [ ] Enable RDS automated backups
- [ ] Configure log retention policies

### Backup
- [ ] Enable RDS automated snapshots (default: 7 days)
- [ ] Export sample data and documentation to S3

### Domain & SSL
- [ ] Point your domain to App Runner or EC2
- [ ] Enable HTTPS
- [ ] Update `ALLOWED_ORIGINS` to match your domain

---

## Cost Estimation (Monthly)

### App Runner Option
- **App Runner**: $5-15 (1 vCPU, 2GB RAM, 1 instance)
- **RDS t3.micro**: $15-20 (20GB storage)
- **Data transfer**: $1-5
- **Total**: ~$20-40/month

### EC2 Option
- **EC2 t2.medium**: $30-35
- **RDS t3.micro**: $15-20
- **EBS storage**: $2-5
- **Total**: ~$50-60/month

**Free Tier Eligibility**: New AWS accounts get 12 months of free tier for RDS and EC2 (restrictions apply).

---

## Cleanup (Avoid Charges)

### Delete App Runner Service
```bash
aws apprunner delete-service --service-arn <APP_RUNNER_ARN> --region us-east-1
```

### Delete RDS Database
```bash
aws rds delete-db-instance --db-instance-identifier businesspulse-db --skip-final-snapshot --region us-east-1
```

### Delete ECR Repository
```bash
aws ecr delete-repository --repository-name businesspulse-ai --force --region us-east-1
```

### Terminate EC2 Instance
```bash
aws ec2 terminate-instances --instance-ids <INSTANCE_ID> --region us-east-1
```

### Delete Security Group
```bash
aws ec2 delete-security-group --group-id $SG_ID --region us-east-1
```

---

## Troubleshooting

### App Runner deployment fails
- Check CloudWatch logs in App Runner console
- Verify ECR image is accessible
- Ensure environment variables are correct

### Database connection errors
- Check RDS security group allows traffic from App Runner or EC2
- Verify DATABASE_URL format: `postgresql://user:pass@host:5432/dbname`
- Ensure database is in "available" state

### CORS errors after deployment
- Add production URL to `ALLOWED_ORIGINS`
- Restart the service after changing environment variables

### High costs
- Use t3.micro or t2.micro instances
- Enable auto-scaling with low thresholds
- Monitor CloudWatch billing alerts

---

## Support

For deployment issues:
- Check AWS CloudWatch logs
- Review backend logs: `docker-compose logs backend`
- Open a GitHub issue

---

**Good luck with your deployment!** 🚀☁️
