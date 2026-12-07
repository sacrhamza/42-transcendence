#!/usr/bin/env python3 

from infisical_sdk import InfisicalSDKClient
import os
from dotenv import dotenv_values
from pathlib import Path


def main():
    config = dotenv_values("secrets.txt")
    
    token = config.get('TOKEN')
    project_id = config.get('PROJECT_ID')
    environment_slug = config.get('ENVIRONMENT_SLUG')
    
    secret_path="/"
    
    client = InfisicalSDKClient(host="https://app.infisical.com", token=token)
    
    # get all secrets from sever
    res = client.secrets.list_secrets(
            project_id=project_id,
            environment_slug=environment_slug,
            secret_path=secret_path
        )
    
    wdir = './secrets/42'
    
    Path(wdir).mkdir(parents=True,exist_ok=True)
    
    for secret in res.secrets:
        key = secret.secretKey
        value = secret.secretValue
        secret_file_name = f'{wdir}/{key.lower()}'
    
        with open(secret_file_name, 'w') as f:
            f.write(value)
    
        print(f'create {secret_file_name}')
    
        print(f'{key}="{value}"')
        print(f'# {secret.secretComment}', end='\n\n')
    
if __name__ == "__main__":
    main()
