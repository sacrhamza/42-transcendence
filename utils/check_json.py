def check_json(data: dict[str, str], skeleton: dict[str, type]):
    for key in data.keys():
        try:
            if key not in skeleton.keys() or  not skeleton[key](data[key]):
                return False
        except ValueError as e:
            return False
    return True

# print(check_json({'heys': 'but', 'but': ''}, {'heys': , 'but': str}))
