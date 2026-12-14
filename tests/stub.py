"""A stub of the GenLayer runtime, enough to run a contract of this repo in plain Python.

web.get is served by a function the test sets; the leader's and the validators' models are functions the test sets;
a test can rewrite the leader's result before the validators see it.
"""

import importlib.util
import json
import sys
import types

CALLER = "0x" + "ab" * 20


class RoundFailed(Exception):
    pass


class _Store:
    def __class_getitem__(cls, item): return ("map" if isinstance(item, tuple) else "list")


class _Address:
    def __init__(self, h): self.as_hex = h


class _Return:
    def __init__(self, calldata): self.calldata = calldata


class Resp:
    def __init__(self, status, doc):
        self.status = status
        self.body = doc if isinstance(doc, bytes) else json.dumps(doc).encode("utf-8")


class World:
    def __init__(self):
        self.web = lambda url: Resp(404, {"message": "Not Found"})
        self.leader_model = lambda prompt: '{"verdict": "UNCLEAR"}'
        self.validator_model = None       # None = same as the leader's
        self.tamper = None                # rec -> rec, applied to the leader's result
        self.validators = 4
        self.prompts = []
        self.urls = []
        self._role = "leader"

    def model(self, prompt):
        self.prompts.append(prompt)
        f = self.leader_model if self._role == "leader" or self.validator_model is None else self.validator_model
        return f(prompt)


def load(path):
    w = World()
    gl = types.ModuleType("genlayer")
    gl.contract = types.SimpleNamespace(Contract=object)
    gl.storage = types.SimpleNamespace(TreeMap=_Store, DynArray=_Store)
    gl.public = types.SimpleNamespace(write=lambda f: f, view=lambda f: f)
    gl.message = types.SimpleNamespace(sender_address=_Address(CALLER))

    def get(url, headers=None):
        w.urls.append(url)
        return w.web(url)

    gl.nondet = types.SimpleNamespace(web=types.SimpleNamespace(get=get), exec_prompt=lambda p: w.model(p))

    def run_nondet(lead, agree):
        w._role = "leader"
        res = lead()
        if w.tamper:
            res = w.tamper(json.loads(json.dumps(res)))
        w._role = "validator"
        for _ in range(w.validators):
            if not agree(_Return(res)):
                raise RoundFailed()
        w._role = "leader"
        return res

    gl.vm = types.SimpleNamespace(run_nondet=run_nondet, Return=_Return)
    sys.modules["genlayer"] = gl
    spec = importlib.util.spec_from_file_location("contract_under_test", path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m, w


def fresh(cls):
    c = cls.__new__(cls)
    for name, kind in cls.__annotations__.items():
        setattr(c, name, {} if kind == "map" else [])
    c.__init__()
    return c
