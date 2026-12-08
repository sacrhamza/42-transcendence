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
    if not token or not environment_slug or not project_id:
        return 
    
    client = InfisicalSDKClient(host="https://app.infisical.com", token=token)
    
    # get all secrets from sever
    res = client.secrets.list_secrets(
            project_id=project_id,
            environment_slug=environment_slug,
            secret_path=secret_path,
            recursive=True
        )
    
    
    for secret in res.secrets:
        key = secret.secretKey
        folder = secret.secretPath
        if folder == '/':
            wdir = './secrets/root'
        else:
            wdir = f'./secrets{folder}'
        Path(wdir).mkdir(exist_ok=True)
        print(wdir)

        secret_file_name = f'{wdir}/{key.lower()}'
        #
        value = secret.secretValue

        with open(secret_file_name, 'w') as f:
            f.write(value)

        print(f'create {secret_file_name}')

        print(f'{key}="{value}"')
        print(f'# {secret.secretComment}', end='\n\n')
    
if __name__ == "__main__":
    main()
