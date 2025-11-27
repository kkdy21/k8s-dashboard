#!/usr/bin/env python3
"""
Test API endpoints to verify kubectl commands work
"""
import requests
import json
import time

BASE_URL = "http://localhost:8000/api/v1"

def test_api():
    # Step 1: Login
    print("1. Testing login...")
    login_data = {
        "hostname": "3.34.204.78",
        "port": 51022,
        "username": "rowan@mz.co.kr",
        "password": "",  # You'll need to add password
        "remember_me": False
    }

    # Get password from user
    password = input("Enter SSH password for rowan@mz.co.kr: ")
    login_data["password"] = password

    response = requests.post(f"{BASE_URL}/auth/login", json=login_data)

    if response.status_code != 200:
        print(f"Login failed: {response.status_code}")
        print(response.text)
        return

    result = response.json()
    session_id = result["session_id"]
    token = result["access_token"]

    print(f"✓ Login successful! Session ID: {session_id[:10]}...")

    # Step 2: Check connection status
    print("\n2. Checking connection status...")
    response = requests.get(f"{BASE_URL}/auth/status?session_id={session_id}")
    print(f"Connection status: {response.json()}")

    # Step 3: Test kubectl availability
    print("\n3. Testing kubectl command execution...")
    command_data = {
        "session_id": session_id,
        "command": "kubectl version --client --output=json"
    }

    response = requests.post(f"{BASE_URL}/k8s/execute", json=command_data)

    if response.status_code == 200:
        result = response.json()
        print(f"kubectl version: Success")
        if result.get("stdout"):
            try:
                version_info = json.loads(result["stdout"])
                print(f"  Client Version: {version_info.get('clientVersion', {}).get('gitVersion', 'unknown')}")
            except:
                print(f"  Output: {result['stdout'][:200]}")
    else:
        print(f"kubectl version: Failed - {response.status_code}")
        print(f"  Error: {response.text}")

    # Step 4: Get namespaces
    print("\n4. Getting namespaces...")
    response = requests.get(f"{BASE_URL}/k8s/namespaces?session_id={session_id}")

    if response.status_code == 200:
        namespaces = response.json()
        print(f"✓ Found {len(namespaces)} namespaces:")
        for ns in namespaces[:5]:  # Show first 5
            print(f"  - {ns['name']} ({ns['status']})")
    else:
        print(f"Failed to get namespaces: {response.status_code}")
        print(f"  Error: {response.text}")

    # Step 5: Get pods
    print("\n5. Getting pods in default namespace...")
    response = requests.get(f"{BASE_URL}/k8s/pods?session_id={session_id}&namespace=default")

    if response.status_code == 200:
        pods = response.json()
        print(f"✓ Found {len(pods)} pods in default namespace:")
        for pod in pods[:5]:  # Show first 5
            print(f"  - {pod['name']} ({pod['status']})")
    else:
        print(f"Failed to get pods: {response.status_code}")
        print(f"  Error: {response.text}")

    # Step 6: Get cluster info
    print("\n6. Getting cluster info...")
    response = requests.get(f"{BASE_URL}/k8s/cluster-info?session_id={session_id}")

    if response.status_code == 200:
        info = response.json()
        print(f"✓ Cluster info retrieved")
        print(f"  Node count: {info['node_count']}")
        if info['cluster_info']:
            lines = info['cluster_info'].split('\n')
            for line in lines[:3]:  # Show first 3 lines
                if line.strip():
                    print(f"  {line.strip()}")
    else:
        print(f"Failed to get cluster info: {response.status_code}")
        print(f"  Error: {response.text}")

    print("\n✅ API test completed!")

if __name__ == "__main__":
    test_api()