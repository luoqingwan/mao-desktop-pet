# Mao 温湿度桥接：读 Uno 串口「温度 X℃ 湿度 Y%」，写 mao-env.json（2026-12-29）
# 由 Mao 主进程用 pythonw 隐藏拉起；独立进程，崩了不影响 Mao 本体。
import json
import os
import re
import socket
import sys
import time

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(BASE, 'mao-env.json')
LOG = os.path.join(BASE, 'mao-env-bridge.log')
PAT = re.compile(r'温度\s*(-?[\d.]+).*?湿度\s*([\d.]+)')


def log(msg):
    try:
        if os.path.exists(LOG) and os.path.getsize(LOG) > 200000:
            os.remove(LOG)
        with open(LOG, 'a', encoding='utf-8') as f:
            f.write(time.strftime('%Y-%m-%d %H:%M:%S ') + msg + '\n')
    except Exception:
        pass


def find_ports():
    # 只认 Arduino 类串口。以前会退而打开 COM1 等主板串口并死守不重扫，
    # Uno 后插上也连不上（2026-12-30 修）。找不到就返回空，主循环每 5 秒重扫。
    from serial.tools import list_ports
    result = []
    for p in list_ports.comports():
        s = ((p.description or '') + ' ' + (p.manufacturer or '')).lower()
        if any(kw in s for kw in ('arduino', 'ch340', 'ch341',
                                  'usb-serial', 'usb serial')):
            result.append(p.device)
    return result


def main():
    # 单实例锁：占住本地端口，第二个实例直接退出
    lock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        lock.bind(('127.0.0.1', 47831))
        lock.listen(1)
    except OSError:
        return
    try:
        import serial
    except ImportError:
        log('pyserial not installed')
        return
    log('bridge start')
    waiting = False
    while True:
        try:
            devices = find_ports()
            if not devices:
                if not waiting:
                    log('no arduino port, waiting')
                    waiting = True
                time.sleep(5)
                continue
            waiting = False
            opened = False
            for dev in devices:
                try:
                    ser = serial.Serial(dev, 9600, timeout=10)
                except Exception:
                    continue
                opened = True
                log('open ' + dev)
                try:
                    while True:
                        line = ser.readline().decode('utf-8', 'ignore')
                        m = PAT.search(line)
                        if not m:
                            continue
                        data = {'temp': float(m.group(1)),
                                'hum': float(m.group(2)),
                                'ts': int(time.time() * 1000)}
                        tmp = OUT + '.tmp'
                        with open(tmp, 'w', encoding='utf-8') as f:
                            json.dump(data, f)
                        os.replace(tmp, OUT)
                except Exception as e:
                    log('read error ' + dev + ': ' + repr(e))
                finally:
                    try:
                        ser.close()
                    except Exception:
                        pass
                break
            if not opened:
                time.sleep(5)
        except Exception as e:
            log('loop error: ' + repr(e))
            time.sleep(5)


if __name__ == '__main__':
    main()
