<?php
// Keep outside the public document root. Use the exact HTTPS hostname without a path.
return [
    'host' => 'pay.yourshop.com',
    'username' => getenv('WEPAY_USERNAME') ?: '',
    'password_hash' => getenv('WEPAY_PASSWORD_HASH') ?: '',
    'allow_topup' => false,
];
