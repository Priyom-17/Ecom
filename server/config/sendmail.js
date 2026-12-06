import nodemailer from 'nodemailer';

let transporter;

function send(to, subject, text) {
    transporter ??= nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: Number(process.env.SMTP_PORT || 465),
        secure: Number(process.env.SMTP_PORT || 465) === 465,
        requireTLS: true,
        auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
        connectionTimeout: 5000,
        greetingTimeout: 5000,
        socketTimeout: 10000,
    });
    return transporter.sendMail({
        from: { name: 'TechMania', address: process.env.EMAIL_USER },
        to, subject, text,
    }).catch(error => {
        console.error('Order notification failed:', error.code || error.name);
        throw error;
    });
}

function orderDetails(order) {
    const items = order.items.map(item =>
        `- ${item.productName || 'Product'} × ${item.quantity} at ৳${item.price}`).join('\n');
    return `Order ${order._id}\n${items}\nTotal due on delivery: ৳${order.total.toFixed(2)}`;
}

export function sendOrderConfirmationEmail(order, customerEmail) {
    return send(customerEmail, 'TechMania order confirmation',
        `Your order has been received.\n\n${orderDetails(order)}`);
}

export function sendOrderNotificationEmail(order) {
    return send(process.env.ADMIN_EMAIL, 'New TechMania order',
        `${orderDetails(order)}\n\nCustomer: ${order.customerName}\nPhone: ${order.customerPhone}`);
}
