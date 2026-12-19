#!/usr/bin/env python3

from infisical_sdk import InfisicalSDKClient
import os
from dotenv import dotenv_values
from pathlib import Path
import sys

def main():
    environment_slug : str | None
    token : str | None
    project_id : str | None

    try:
        token = os.environ['TOKEN']
        project_id = os.environ['PROJECT_ID']
        environment_slug = os.environ['ENVIRONMENT_SLUG']
        print("from env")
    except KeyError as e:
        config = dotenv_values("secrets.txt")
        if not config:
            print("error config is None")
            sys.exit(20)
        token = config.get('TOKEN')
        project_id = config.get('PROJECT_ID')
        environment_slug = config.get('ENVIRONMENT_SLUG')

    
    secret_path="/"
    if not token or not environment_slug or not project_id:
        print("creds are None")
        sys.exit(20)
    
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
            wdir = f'./secrets/{folder}'
        Path(wdir).mkdir(exist_ok=True)
        os.chown(wdir, 1000, 1000)
        print(wdir)

        secret_file_name = f'{wdir}/{key.lower()}'
        value = secret.secretValue

        file_path = Path(secret_file_name)
        file_path.write_text(value)
        os.chown(file_path, 1000, 1000)

        print(f'create {secret_file_name}')

        print(f'{key}="{value}"')
        print(f'# {secret.secretComment}', end='\n\n')
    
if __name__ == "__main__":
    main()
