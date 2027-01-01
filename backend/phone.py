"""Run as python -m backend.phone: this computer on localhost, plus an encrypted address for a phone on the same Wi-Fi."""
import asyncio
import contextlib
import datetime
import ipaddress
import os
import socket
import sys
from pathlib import Path

import uvicorn
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import ExtendedKeyUsageOID, NameOID


def address():
    # Connecting a UDP socket sends nothing; it only picks the network in use
    with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as s:
        s.connect(("192.0.2.1",9))
        return s.getsockname()[0]

def certificate(folder:Path,host:str):
    """Keep one certificate per address, so the phone only has to accept it once."""
    folder.mkdir(parents=True,exist_ok=True)
    cert,key=folder/"phone.pem",folder/"phone.key"
    now=datetime.datetime.now(datetime.UTC);ip=ipaddress.ip_address(host)
    if cert.exists() and key.exists():
        old=x509.load_pem_x509_certificate(cert.read_bytes())
        names=old.extensions.get_extension_for_class(x509.SubjectAlternativeName).value.get_values_for_type(x509.IPAddress)
        if ip in names and old.not_valid_after_utc>now+datetime.timedelta(days=7):return cert,key
    private=ec.generate_private_key(ec.SECP256R1())
    name=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,"PromptFlow Studio")])
    made=(x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(private.public_key())
        .serial_number(x509.random_serial_number()).not_valid_before(now-datetime.timedelta(days=1)).not_valid_after(now+datetime.timedelta(days=397))
        .add_extension(x509.SubjectAlternativeName([x509.IPAddress(ip)]),critical=False)
        .add_extension(x509.BasicConstraints(ca=False,path_length=None),critical=True)
        .add_extension(x509.ExtendedKeyUsage([ExtendedKeyUsageOID.SERVER_AUTH]),critical=False)
        .sign(private,hashes.SHA256()))
    key.write_bytes(private.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))
    os.chmod(key,0o600)
    cert.write_bytes(made.public_bytes(serialization.Encoding.PEM))
    return cert,key

def free(host,port):
    with socket.socket() as s:
        try:s.bind((host,port));return True
        except OSError:return False

class Quiet(uvicorn.Server):
    """The main server handles Ctrl+C for both."""
    @contextlib.contextmanager
    def capture_signals(self):yield

async def serve(app,host,port,phone_port,cert,key):
    main=uvicorn.Server(uvicorn.Config(app,host="127.0.0.1",port=port))
    phone=Quiet(uvicorn.Config(app,host=host,port=phone_port,ssl_certfile=cert,ssl_keyfile=key,lifespan="off",proxy_headers=False))
    async def run():
        try:await main.serve()
        finally:phone.should_exit=True
    await asyncio.gather(run(),phone.serve())

def main():
    port,phone_port=int(os.getenv("PF_PORT","8000")),int(os.getenv("PF_PHONE_PORT","8443"))
    try:host=os.getenv("PF_PHONE_HOST") or address()
    except OSError:sys.exit("This computer is not connected to a network. Connect it to your Wi-Fi and try again.")
    if not free("127.0.0.1",port):sys.exit("PromptFlow Studio is already running. Close its other window, then start this again.")
    if not free(host,phone_port):sys.exit(f"Port {phone_port} is used by another program. Close it, then start this again.")
    os.environ["PF_LOCAL"]="1"
    from . import auth
    from .db import data_dir
    from .main import app
    cert,key=certificate(data_dir/"phone",host)
    auth.phone_url=f"https://{host}:{phone_port}"
    print(f"Phone address: {auth.phone_url} (same Wi-Fi only). Scan the code shown in the app.")
    asyncio.run(serve(app,host,port,phone_port,cert,key))

if __name__=="__main__":main()
