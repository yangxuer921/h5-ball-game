// ==================== 【1. 游戏常量与状态定义】 ====================
const GameState = {
    START: 'start',
    PLAYING: 'playing',
    GAME_OVER: 'game_over'
};

const KEYS = {
    LEFT: 'ArrowLeft',
    RIGHT: 'ArrowRight',
    SPACE: ' '
};

// ==================== 【2. 游戏对象类（面向对象核心）】 ====================

// 基础游戏对象类
class GameObject {
    constructor(x, y, width, height) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
    }

    // 绘制方法（由子类实现）
    draw(ctx) {}
    // 更新方法（由子类实现）
    update(deltaTime) {}
}

// 挡板类
class Paddle extends GameObject {
    constructor(x, y, width, height, speed) {
        super(x, y, width, height);
        this.speed = speed;
        this.color = '#C683D7';
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
        // 添加简单阴影效果
        ctx.strokeStyle = '#2980b9';
        ctx.lineWidth = 2;
        ctx.strokeRect(this.x, this.y, this.width, this.height);
    }

    move(direction, canvasWidth) {
        if (direction === 'left' && this.x > 0) {
            this.x -= this.speed;
        }
        if (direction === 'right' && this.x + this.width < canvasWidth) {
            this.x += this.speed;
        }
    }
}

// 小球类
class Ball extends GameObject {
    constructor(x, y, radius, baseSpeed = 5) {
        super(x - radius, y - radius, radius * 2, radius * 2); // 将圆心坐标转换为矩形边界
        this.radius = radius;
        this.baseSpeed = baseSpeed;
        this.reset();
        this.color = '#FFEA77';
    }

    // 重置球的状态
    reset() {
        this.dx = this.baseSpeed * (Math.random() > 0.5 ? 1 : -1); // 随机初始方向
        this.dy = this.baseSpeed;
        this.currentSpeed = this.baseSpeed;
    }

    draw(ctx) {
        ctx.beginPath();
        ctx.arc(this.x + this.radius, this.y + this.radius, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.closePath();
    }

    update(deltaTime) {
        // 基于时间增量更新位置，使运动与帧率无关
        this.x += this.dx; // (deltaTime/16.67) 此处简化，实际可按需加入时间因子
        this.y += this.dy;
    }

    // 增加速度（难度递增）
    increaseSpeed(factor) {
        this.currentSpeed *= factor;
        this.dx = Math.sign(this.dx) * this.currentSpeed;
        this.dy = Math.sign(this.dy) * this.currentSpeed;
    }
}

// ==================== 【3. 主游戏类（核心架构）】 ====================
class Game {
    constructor(canvasId) {
        // 获取Canvas上下文
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.backgroundImage = new Image();
        this.backgroundImage.src = './background.jpg'; 
        this.backgroundImage.onload = () => console.log('背景图片加载成功');
        

        // 初始化游戏对象
        this.paddle = new Paddle(
            this.canvas.width / 2 - 50,
            this.canvas.height - 30,
            100, 15, 10
        );
        this.ball = new Ball(
            this.canvas.width / 2,
            this.canvas.height / 2,
            10, 5
        );

        // 游戏状态
        this.state = GameState.START;
        this.score = 0;
        this.highScore = parseInt(localStorage.getItem('ballCatchHighScore')) || 0;
        this.lives = 3; // 添加生命值概念

        // 游戏循环控制
        this.lastTime = 0;
        this.isRunning = false;

        // 绑定键盘事件
        this.keysPressed = {};
        this.bindEvents();

        // 初始化绘制
        this.drawStartScreen();
    }

    // ==================== 【4. 事件绑定与输入处理】 ====================
    bindEvents() {
        document.addEventListener('keydown', (e) => {
            this.keysPressed[e.key] = true;
            // 空格键控制游戏开始/重启
            if (e.key === KEYS.SPACE) {
                if (this.state === GameState.START) {
                    this.start();
                } else if (this.state === GameState.GAME_OVER) {
                    this.restart();
                }
            }
        });

        document.addEventListener('keyup', (e) => {
            this.keysPressed[e.key] = false;
        });

        // 移动端触摸事件支持（基础版）
        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            const rect = this.canvas.getBoundingClientRect();
            this.paddle.x = touch.clientX - rect.left - this.paddle.width / 2;
            // 边界检查
            this.paddle.x = Math.max(0, Math.min(this.paddle.x, this.canvas.width - this.paddle.width));
        });
    }

    handleInput() {
        if (this.keysPressed[KEYS.LEFT]) {
            this.paddle.move('left', this.canvas.width);
        }
        if (this.keysPressed[KEYS.RIGHT]) {
            this.paddle.move('right', this.canvas.width);
        }
    }

    // ==================== 【5. 核心游戏逻辑】 ====================

    // 精确实用的矩形-圆形碰撞检测
    checkCollision(paddle, ball) {
        // 计算球的中心点
        const ballCenterX = ball.x + ball.radius;
        const ballCenterY = ball.y + ball.radius;

        // 找到矩形上距离球心最近的点
        const closestX = Math.max(paddle.x, Math.min(ballCenterX, paddle.x + paddle.width));
        const closestY = Math.max(paddle.y, Math.min(ballCenterY, paddle.y + paddle.height));

        // 计算最近点到球心的距离
        const distanceX = ballCenterX - closestX;
        const distanceY = ballCenterY - closestY;
        const distanceSquared = distanceX * distanceX + distanceY * distanceY;

        // 判断是否发生碰撞
        return distanceSquared < (ball.radius * ball.radius);
    }

    updateGame() {
        // 更新球的位置
        this.ball.update();

        // 边界碰撞检测（左右墙和天花板）
        if (this.ball.x <= 0 || this.ball.x + this.ball.width >= this.canvas.width) {
            this.ball.dx = -this.ball.dx;
        }
        if (this.ball.y <= 0) {
            this.ball.dy = -this.ball.dy;
        }

        // 球落地检测
        if (this.ball.y + this.ball.height >= this.canvas.height) {
            this.lives--;
            if (this.lives <= 0) {
                this.gameOver();
                return;
            }
            // 重置球的位置
            this.ball.x = this.canvas.width / 2 - this.ball.radius;
            this.ball.y = this.canvas.height / 2 - this.ball.radius;
            this.ball.reset();
        }

        // 与挡板的碰撞检测
        if (this.checkCollision(this.paddle, this.ball)) {
            this.ball.dy = -Math.abs(this.ball.dy); // 确保向上反弹

            // 根据击中挡板的位置改变反弹角度（增强可玩性）
            const hitPos = (this.ball.x + this.ball.radius - this.paddle.x) / this.paddle.width;
            this.ball.dx = 10 * (hitPos - 0.5); // -5 到 5 的角度变化

            this.score++;
            
            // 每得5分增加一次难度（球速加快10%）
            if (this.score % 5 === 0) {
                this.ball.increaseSpeed(1.1);
            }

            // 更新最高分
            if (this.score > this.highScore) {
                this.highScore = this.score;
                localStorage.setItem('ballCatchHighScore', this.highScore);
            }
        }
    }

    // ==================== 【6. 绘制与渲染】 ====================
    clearCanvas() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    drawHUD() {
    // 使用更清晰的字体和颜色绘制HUD
    this.ctx.fillStyle = '#E0E0E0'; // 深灰色，更清晰
    this.ctx.font = 'bold 18px "Arial", sans-serif'; // 使用加粗的通用字体
    this.ctx.textAlign = 'left'; // 左对齐

    // 绘制当前分数（距离左侧20像素，顶部30像素）
    this.ctx.fillText(`分数: ${this.score}`, 20, 30);

    // 绘制历史最高分（在同一列，向下间隔30像素）
    this.ctx.fillText(`最高分: ${this.highScore}`, 20, 60);

    // 绘制生命值（右对齐，距离右侧20像素）
    this.ctx.textAlign = 'right';
    // 为了最大兼容性，将心形符号改为文本，如果显示异常可尝试 '♥'
    this.ctx.fillText(`生命: ${'♥'.repeat(this.lives)}`, this.canvas.width - 20, 30);

    // 绘制操作提示（根据不同状态）
    this.ctx.textAlign = 'center';
    this.ctx.fillStyle = '#7f8c8d'; // 灰色提示文字
    if (this.state === GameState.START) {
        this.ctx.font = '20px Arial';
        this.ctx.fillText('按空格键开始游戏', this.canvas.width / 2, this.canvas.height / 2 + 60);
        this.ctx.fillText('使用 ← → 箭头控制挡板', this.canvas.width / 2, this.canvas.height / 2 + 90);
    }
    if (this.state === GameState.PLAYING) {
        // 游戏进行中，可以在屏幕下方显示简短提示
        this.ctx.font = '16px Arial';
        this.ctx.fillText('左右移动，接住小球！', this.canvas.width / 2, this.canvas.height - 10);
    }
}

    drawStartScreen() {
        this.clearCanvas();
        this.ctx.fillStyle = '#34495e';
        this.ctx.font = '36px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('方块接球', this.canvas.width / 2, this.canvas.height / 2 - 40);
        this.ctx.font = '20px Arial';
        this.ctx.fillStyle = '#7f8c8d';
        this.ctx.fillText('一个H5游戏开发演示', this.canvas.width / 2, this.canvas.height / 2 + 10);
        this.drawHUD();
    }

    drawGameOverScreen() {
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.ctx.fillStyle = '#e74c3c';
        this.ctx.font = '48px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('游戏结束', this.canvas.width / 2, this.canvas.height / 2 - 50);
        
        this.ctx.fillStyle = '#ecf0f1';
        this.ctx.font = '24px Arial';
        this.ctx.fillText(`最终分数: ${this.score}`, this.canvas.width / 2, this.canvas.height / 2 + 10);
        this.ctx.fillText('按空格键重新开始', this.canvas.width / 2, this.canvas.height / 2 + 60);
    }

    render() {
        this.clearCanvas();
         if (this.backgroundImage && this.backgroundImage.complete) {
        this.ctx.drawImage(this.backgroundImage, 0, 0, this.canvas.width, this.canvas.height);
    }
        // 绘制游戏对象
        this.paddle.draw(this.ctx);
        this.ball.draw(this.ctx);
        
        // 绘制UI
        this.drawHUD();
        
        // 如果游戏结束，绘制结束画面
        if (this.state === GameState.GAME_OVER) {
            this.drawGameOverScreen();
        }
    }

    // ==================== 【7. 游戏状态控制】 ====================
    start() {
        this.state = GameState.PLAYING;
        this.isRunning = true;
        this.lastTime = performance.now();
        this.gameLoop();
    }

    gameOver() {
        this.state = GameState.GAME_OVER;
        this.isRunning = false;
    }

    restart() {
        this.score = 0;
        this.lives = 3;
        this.ball.reset();
        this.paddle.x = this.canvas.width / 2 - this.paddle.width / 2;
        this.state = GameState.PLAYING;
        this.isRunning = true;
        this.lastTime = performance.now();
        this.gameLoop();
    }

    // ==================== 【8. 游戏主循环（核心引擎）】 ====================
    gameLoop(currentTime = 0) {
        if (!this.isRunning) return;

        // 计算时间增量（使动画帧率无关）
        const deltaTime = currentTime - this.lastTime;
        this.lastTime = currentTime;

        // 处理输入
        this.handleInput();

        // 更新游戏状态（仅在游戏进行时）
        if (this.state === GameState.PLAYING) {
            this.updateGame();
        }

        // 渲染
        this.render();

        // 请求下一帧
        requestAnimationFrame((time) => this.gameLoop(time));
    }
}

// ==================== 【9. 初始化游戏】 ====================
// 当页面加载完成后初始化游戏
window.addEventListener('load', () => {
    const game = new Game('gameCanvas');
    // 游戏实例可全局访问，便于调试
    window.myGame = game;
});