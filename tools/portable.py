"""Pack the stand-alone game, short film and screenshot viewer without development files."""
import re
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'release'
OUT.mkdir(exist_ok=True)
archive = OUT / '星夜之城-离线包.zip'
preview = ROOT / 'preview'
pics = sorted(preview.glob('[0-9][0-9]-*.png'))
if len(pics) != 15:
    raise RuntimeError('没有找到 15 张原图，请先运行 npm run screenshots')

viewer = (preview / 'index.html').read_text('utf-8')
viewer = viewer.replace('../dist/星夜之城.html', '../星夜之城.html')
viewer = re.sub(r'　<a [^>]*href="\./星夜之城\.mp4">[^<]*</a>', '', viewer)
if 'href="./星夜之城.mp4"' in viewer or '../dist/' in viewer:
    raise RuntimeError('请检查影集中的相对路径')

guide = """星夜之城
请先完整解压。双击「星夜之城.html」，用支持 WebGL 2 的浏览器进入星城。仅游玩时只需要这一个文件。
「漫游影集」中的 index.html 可以拖动分隔线比较同一机位的两种画风，另有 15 张原始截图和 32 秒实机短片。

首次进入可看 28 秒序章，按 Esc 跳过。点左上角「画境与坐骑」或按 J 重看、切换画境、选择坐骑。
按 G 骑乘羽蛇龙，按 K 骑乘机关蜂鸟。沿固定路线巡游时，移动鼠标环视，W 加速、S 减速，F 离开后自由飞行。
在星城的月门按 E 可进入月影秘林。按 M 看地图，靠近三朵梦花按 E 唤醒蝶群。可从画门返回星城。
秘林里跟随金色光点或点击任务查看地图。拜访蜂后，用梦花花粉给同色果树授粉，再按 E 摘果、喂兔子。
前往回声菇谷按顺序点蘑菇，在观星台点击七艘飞碟，在风铃航道飞过九环。按 Esc 暂停，再选择「退出挑战」。
击碎星荚收集种子。按 1–3 切换花种，Z 播种，R 收回。集齐九枚花瓣后，去岁轮神树迎接春天。
在星河长桥上按 W 前进，移动鼠标环视，点击画面锁定鼠标，Esc 打开地图、画境与坐骑、音乐和操作菜单。用中央十字瞄准，左键击碎星晶、陶罐、桥栏或遗迹石块，按 R 可复原。
首次点击或按键后音乐响起。点右上角音符或按 N 打开星夜原声，切换随景、列表或单曲循环，分别调节音乐和音效。按 V 静音或恢复声音。
八首纯音乐由海绵音乐 AI 生成，已内置于离线游戏。进入花园、走进神殿或起飞时，音乐会随场景淡入淡出。
F 切换飞行。飞行中按空格上升，按 Q 或 C 下降。按住 Shift 可以加速。
按 M 打开地图。前往「流星天穹」，按住 W 飞向金色星核。到「青羽花园」按 E 唤醒蜂鸟，再按一次召回。
在星城按 B 或点击右上角的立方体，在油画与方块模式之间切换。在方块模式中，按 1 至 5 选材，右键放置，左键拆除。
手机端左侧摇杆移动，右侧拖动环视。切换到方块模式后，选材、点「搭建」，轻触石面放置。点「完成」后可拆除。
按 H 隐藏界面，按 P 保存画面，按 T 自动巡游。更多操作可在右上角的问号中查看。

进度记录在当前浏览器本地。请保留文件位置。换浏览器、移动文件或清除站点数据后，存档可能不会跟随。
"""
prefix = '星夜之城/'
with ZipFile(archive, 'w', compression=ZIP_DEFLATED, compresslevel=6) as z:
    z.write(ROOT / 'dist/星夜之城.html', prefix + '星夜之城.html')
    z.writestr(prefix + '快速上手.txt', guide.encode('utf-8-sig'))
    z.writestr(prefix + '漫游影集/index.html', viewer)
    for p in [*pics, *sorted((preview / 'thumbs').glob('*.webp')), preview / '双境漫游.mp4']:
        z.write(p, prefix + '漫游影集/' + p.relative_to(preview).as_posix(), compress_type=ZIP_STORED)
with ZipFile(archive) as z:
    if z.testzip() is not None:
        raise RuntimeError('压缩包校验失败')
    print('ZIP',len(z.namelist()),'files,',round(archive.stat().st_size / 1048576, 2),'MiB')
